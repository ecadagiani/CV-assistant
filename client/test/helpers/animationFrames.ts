/** The frames of the browser, played one by one: installs them, and gives the function that plays the next ones. */
import { vi } from 'vitest';

export function stubAnimationFrames() {
  let waiting = new Map<number, FrameRequestCallback>();
  let count = 0;
  let now = 0;
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
    waiting.set(++count, callback);
    return count;
  });
  vi.stubGlobal('cancelAnimationFrame', (id: number) => waiting.delete(id));

  return {
    isWaiting: () => waiting.size > 0,
    /** Plays the frames asked for during this time, 60 for each second. */
    play: (seconds: number) => {
      for (let frame = 0; frame < Math.max(1, Math.round(seconds * 60)); frame++) {
        now += 1000 / 60;
        const callbacks = waiting;
        waiting = new Map();
        for (const callback of callbacks.values()) callback(now);
      }
    },
    /** Time goes by without a frame. */
    wait: (seconds: number) => {
      now += seconds * 1000;
    },
  };
}
