import _ from 'lodash';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';

import { TOOLS } from './registry.ts';

describe('TOOLS', () => {
  it('gives each tool a name of its own', () => {
    expect(_.uniqBy(TOOLS, 'name')).toHaveLength(TOOLS.length);
  });

  it.each(TOOLS)('declares $name as the three providers accept it', ({ input, name }) => {
    expect(name).toMatch(/^\w{1,64}$/);
    expect(z.toJSONSchema(input, { io: 'input' })).toMatchObject({ additionalProperties: false, type: 'object' });
  });
});
