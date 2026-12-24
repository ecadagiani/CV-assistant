import { describe, expect, it } from 'vitest';

import { createMouseWatch } from './mouseWatch.ts';

const SIZE = 400;

describe('the mouse', () => {
  it('catches the eye when it comes in', () => {
    const mouse = createMouseWatch();

    expect(mouse.catchesEye(0, SIZE)).toBe(false);

    mouse.follow({ x: 0, y: 0 }, 0);

    expect(mouse.catchesEye(0, SIZE)).toBe(true);
  });

  it('has to travel to catch it again', () => {
    const mouse = createMouseWatch();
    mouse.follow({ x: 0, y: 0 }, 0);
    mouse.see();
    mouse.follow({ x: 30, y: 0 }, 1);

    expect(mouse.catchesEye(1, SIZE)).toBe(false);

    mouse.follow({ x: 60, y: 0 }, 1.1);

    expect(mouse.catchesEye(1.1, SIZE)).toBe(true);
  });

  it('is not looked at once it is still', () => {
    const mouse = createMouseWatch();
    mouse.follow({ x: 0, y: 0 }, 0);
    mouse.follow({ x: 0, y: 0 }, 0.5);

    expect(mouse.isMoving(0.5)).toBe(false);
    expect(mouse.catchesEye(0.5, SIZE)).toBe(false);
  });

  it('is left alone for a while after a look', () => {
    const mouse = createMouseWatch();
    mouse.follow({ x: 0, y: 0 }, 0);
    mouse.leave(2);
    mouse.follow({ x: 300, y: 0 }, 1);

    expect(mouse.catchesEye(1, SIZE)).toBe(false);

    mouse.follow({ x: 310, y: 0 }, 2.1);

    expect(mouse.catchesEye(2.1, SIZE)).toBe(true);
  });

  it('is still where it was last when it leaves the page', () => {
    const mouse = createMouseWatch();
    mouse.follow({ x: 5, y: 6 }, 0);
    mouse.follow(null, 1);

    expect(mouse.place()).toStrictEqual({ x: 5, y: 6 });
  });
});
