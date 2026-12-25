import { describe, expect, it } from 'vitest';

import { nextLook } from './looks';

describe('nextLook', () => {
  it.each([
    { occupation: 'idle', subject: 'away' },
    { occupation: 'listening', subject: 'caret' },
    { occupation: 'reading', subject: 'text' },
  ] as const)('should look back at the visitor when the head was looking $subject', ({ occupation, subject }) => {
    expect(nextLook(occupation, subject, () => 0.5).subject).toBe('visitor');
  });

  it.each([
    { chance: 0, next: 'away' },
    { chance: 0.5, next: 'glance' },
    { chance: 1, next: 'text' },
  ])('should look elsewhere ($next) when the head was looking at the visitor', ({ chance, next }) => {
    expect(nextLook('idle', 'visitor', () => chance).subject).toBe(next);
  });

  // after a look away, it comes back 72 times out of 100
  it.each([
    { chance: 0.72, next: 'visitor' },
    { chance: 0.73, next: 'glance' },
  ])('should go from a look away to the $next when the chance is $chance', ({ chance, next }) => {
    expect(nextLook('idle', 'away', () => chance).subject).toBe(next);
  });

  it('should not come back to the visitor each time when the head thinks', () => {
    expect(nextLook('thinking', 'up', () => 0.5).subject).toBe('away');
  });
});
