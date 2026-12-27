import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';

import { MetaContext } from 'src/hooks/useMeta';
import Theme from 'src/ui/Theme';

import { SAMPLE_META } from '../../../test/sampleMeta';
import ChatLink from './ChatLink';

it('should open the chat of the user, read-only, in a new tab', () => {
  render(
    <Theme>
      <MetaContext value={{ ...SAMPLE_META, frontUrl: 'https://chat.example' }}>
        <ChatLink userSecret="secret-1" />
      </MetaContext>
    </Theme>,
  );

  const link = screen.getByRole('link');
  expect(link.getAttribute('href')).toBe(
    'https://chat.example?allConversations=true&incognito=true#userSecret=secret-1',
  );
  expect(link.getAttribute('target')).toBe('_blank');
});
