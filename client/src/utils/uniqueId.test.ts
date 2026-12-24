import { describe, expect, it } from 'vitest';

import { uniqueId } from './uniqueId';

describe('uniqueId', () => {
  it('should start with its prefix', () => {
    expect(uniqueId('button-')).toMatch(/^button-\d+$/);
  });

  it('should differ from the last one', () => {
    expect(uniqueId('button-')).not.toBe(uniqueId('button-'));
  });
});
