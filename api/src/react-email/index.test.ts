/**
 * Builds the HTML of the emails: `npm run email:build` runs this file with `--update`, which writes
 * `dist/`. Without it, the test fails when `dist/` is not the render of the current source.
 */
import React from 'react';
import { render } from 'react-email';
import { describe, expect, it } from 'vitest';

import NewContactSimple from './emails/NewContactSimple.tsx';

describe('dist/NewContactSimple.html', () => {
  it('is the render of emails/NewContactSimple.tsx with a placeholder in each prop', async () => {
    const html = await render(
      React.createElement(NewContactSimple, {
        body: '{{body}}',
        conversationsLink: '{{conversationsLink}}',
        email: '{{email}}',
        name: '{{name}}',
      }),
      { pretty: true },
    );

    await expect(html).toMatchFileSnapshot('./dist/NewContactSimple.html');
  });
});
