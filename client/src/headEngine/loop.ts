/** Plays the frames, and sleeps when nothing moves or nobody can see the head. */
import { clamp } from './math';

/** The length of the first frame after a sleep, in seconds. */
const FIRST_FRAME = 1 / 60;

/** In seconds. A late frame slows the head down instead of making it jump. Never 0: speeds are divided by it. */
export const timeStepOf = (elapsed: number): number => clamp(elapsed, 0.001, 0.05);

type Loop = {
  stop: () => void;
  /** Asks for a frame, unless one is coming or nobody can see it. */
  wake: () => void;
};

type LoopEvents = {
  /** Draws a frame, `elapsed` seconds after the previous one. Returns whether another one must follow. */
  onFrame: (elapsed: number) => boolean;
  /** The page is hidden, at the start or later. */
  onHidden: () => void;
};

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

  /** Forgets the time too: however long it sleeps, the head goes on from where it was. */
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
