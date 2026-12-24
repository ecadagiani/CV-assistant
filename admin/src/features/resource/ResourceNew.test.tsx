import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { getDescriptor } from 'src/resources';
import Theme from 'src/ui/Theme';

import ResourceNew from './ResourceNew';

describe('ResourceNew', () => {
  it('should refuse a collection that only the chat fills', () => {
    render(
      <Theme>
        <ResourceNew descriptor={getDescriptor('llm-limiters')} />
      </Theme>,
    );

    expect(screen.getByRole('alert').textContent).toBe('A document of this collection cannot be created here.');
  });
});
