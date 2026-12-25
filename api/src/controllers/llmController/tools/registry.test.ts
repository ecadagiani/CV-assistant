import _ from 'lodash';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';

import { TOOLS } from './registry.ts';

describe('TOOLS', () => {
  it('should give each tool a name of its own', () => {
    expect(_.uniqBy(TOOLS, 'name')).toStrictEqual(TOOLS);
  });

  it.each(TOOLS)('should declare $name as the three providers accept it', ({ inputSchema, name }) => {
    expect(name).toMatch(/^\w{1,64}$/);
    expect(z.toJSONSchema(inputSchema, { io: 'input' })).toMatchObject({ additionalProperties: false, type: 'object' });
  });
});
