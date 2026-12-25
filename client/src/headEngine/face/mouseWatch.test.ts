import { describe, expect, it } from 'vitest';

import { createMouseWatch } from './mouseWatch';

/** The head is 400 pixels tall: a mouse has to travel 40 pixels to catch its eye again. */
const HEAD_SIZE = 400;

describe('createMouseWatch', () => {
  describe('catchesEye', () => {
    it('should be false when no mouse came', () => {
      expect(createMouseWatch().catchesEye(0, HEAD_SIZE)).toBe(false);
    });

    it('should be true when a mouse comes in', () => {
      const mouse = createMouseWatch();

      mouse.follow({ x: 0, y: 0 }, 0);

      expect(mouse.catchesEye(0, HEAD_SIZE)).toBe(true);
    });

    it.each([
      { catches: false, x: 30 },
      { catches: true, x: 50 },
    ])('should be $catches when the mouse went $x pixels away since the last look', ({ catches, x }) => {
      const mouse = createMouseWatch();
      mouse.follow({ x: 0, y: 0 }, 0);
      mouse.leave(0);

      mouse.follow({ x, y: 0 }, 1);

      expect(mouse.catchesEye(1, HEAD_SIZE)).toBe(catches);
    });

    it('should be false when the mouse stopped 0.2 s ago', () => {
      const mouse = createMouseWatch();
      mouse.follow({ x: 0, y: 0 }, 0);

      mouse.follow({ x: 0, y: 0 }, 0.2);

      expect(mouse.catchesEye(0.2, HEAD_SIZE)).toBe(false);
    });

    it.each([
      { catches: false, time: 1.9 },
      { catches: true, time: 2 },
    ])('should be $catches at $time s when the head leaves the mouse until 2 s', ({ catches, time }) => {
      const mouse = createMouseWatch();
      mouse.follow({ x: 0, y: 0 }, 0);
      mouse.leave(2);

      mouse.follow({ x: 300, y: 0 }, time);

      expect(mouse.catchesEye(time, HEAD_SIZE)).toBe(catches);
    });
  });

  describe('place', () => {
    it('should be the last one when the mouse has left the page', () => {
      const mouse = createMouseWatch();
      mouse.follow({ x: 5, y: 6 }, 0);

      mouse.follow(null, 1);

      expect(mouse.place()).toStrictEqual({ x: 5, y: 6 });
    });
  });
});
