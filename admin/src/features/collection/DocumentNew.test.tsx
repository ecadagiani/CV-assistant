import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { getDescriptor } from 'src/collections';
import Theme from 'src/ui/Theme';

import DocumentNew from './DocumentNew';

describe('DocumentNew', () => {
  it('should refuse a collection that only the chat fills', () => {
    render(
      <Theme>
        <DocumentNew descriptor={getDescriptor('llm-limiters')} />
      </Theme>,
    );

    expect(screen.getByRole('alert').textContent).toBe('A document of this collection cannot be created here.');
  });
});
