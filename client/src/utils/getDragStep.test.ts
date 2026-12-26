import { describe, expect, it } from 'vitest';

import { getDragStep } from './getDragStep';

describe('getDragStep', () => {
  it.each([
    { across: -57, step: 1 },
    { across: -56, step: 0 },
    { across: 56, step: 0 },
    { across: 57, step: -1 },
  ])('should be $step when the drag goes $across px sideways', ({ across, step }) => {
    expect(getDragStep(across)).toBe(step);
  });
});
