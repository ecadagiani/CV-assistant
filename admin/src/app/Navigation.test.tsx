import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import Theme from 'src/ui/Theme';

import Navigation from './Navigation';

describe('Navigation', () => {
  it('should link to every screen, the dashboard first', () => {
    render(
      <Theme>
        <Navigation route={{ page: 'dashboard' }} />
      </Theme>,
    );

    expect(screen.getAllByRole('link').map((link) => link.getAttribute('href'))).toStrictEqual([
      '#/',
      '#/users',
      '#/conversations',
      '#/messages',
      '#/semantic-caches',
      '#/llm-limiters',
      '#/knowledges',
      '#/bans',
      '#/settings',
    ]);
  });

  it('should mark the collection of the current page', () => {
    render(
      <Theme>
        <Navigation route={{ collection: 'bans', id: '64b7f0', page: 'show' }} />
      </Theme>,
    );

    expect(screen.getByRole('link', { current: 'page' }).textContent).toBe('Bans');
  });
});
