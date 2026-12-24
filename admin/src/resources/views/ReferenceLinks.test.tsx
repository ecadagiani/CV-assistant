import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import Theme from 'src/ui/Theme';

import ReferenceLinks from './ReferenceLinks';

describe('ReferenceLinks', () => {
  it('should link each document to its page', () => {
    render(
      <Theme>
        <ReferenceLinks ids={['64b7f0', '64b7f1']} resource="knowledges" />
      </Theme>,
    );

    expect(screen.getAllByRole('link').map((link) => link.getAttribute('href'))).toStrictEqual([
      '#/knowledges/64b7f0',
      '#/knowledges/64b7f1',
    ]);
  });

  it.each([[undefined], [[]]])('should show a dash when the ids are %j', (ids) => {
    render(
      <Theme>
        <ReferenceLinks ids={ids} resource="knowledges" />
      </Theme>,
    );

    expect(screen.getByText('—')).toBeDefined();
  });
});
