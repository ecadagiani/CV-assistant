/** The email that npm run build --workspace email last built: its French texts come from its template. */
import { describe, expect, it } from 'vitest';

import { renderContactEmail } from './contactEmail.ts';

const contact = { body: 'Hello', email: 'sam@example.test', name: 'Sam', userId: 'user-1' };

describe('renderContactEmail', () => {
  it.each([
    ['the name of the visitor', '<strong>Sam</strong> vous a envoyé un message'],
    ['the message', 'Hello'],
    ['the address of the visitor', '>sam@example.test</a'],
    ['a link to reply', 'href="mailto:sam@example.test"'],
    [
      'a link to the conversations of the visitor',
      'href="http://localhost:3000?userId=&quot;user-1&quot;&amp;allConversations=true&amp;incognito=true"',
    ],
  ])('should show %s', (_content, html) => {
    expect(renderContactEmail(contact)).toContain(html);
  });

  it('should leave no placeholder of the template', () => {
    expect(renderContactEmail(contact)).not.toMatch(/\{\{\w+\}\}/u);
  });

  it.each([
    ['message', { body: '<img src=x onerror=alert(1)>' }, '&lt;img src=x onerror=alert(1)&gt;'],
    ['name', { name: "<b>Sam</b> O'Neil" }, '<strong>&lt;b&gt;Sam&lt;/b&gt; O&#39;Neil</strong>'],
    ['address', { email: '"><script>' }, 'href="mailto:&quot;&gt;&lt;script&gt;"'],
    ['user id', { userId: '"><script>' }, '?userId=&quot;&quot;&gt;&lt;script&gt;&quot;&amp;'],
  ])('should show the markup of the %s as text when a visitor types some', (_field, typed, html) => {
    expect(renderContactEmail({ ...contact, ...typed })).toContain(html);
  });

  it('should show an HTML entity as the visitor typed it', () => {
    expect(renderContactEmail({ ...contact, body: '&amp; in HTML' })).toContain('&amp;amp; in HTML');
  });

  it('should keep the line breaks of the message', () => {
    const html = renderContactEmail({ ...contact, body: 'First line\n\nSecond paragraph' });

    expect(html).toContain('First line<br /><br />Second paragraph');
  });

  it('should show a placeholder that the visitor typed', () => {
    expect(renderContactEmail({ ...contact, body: 'my {{email}}' })).toContain('my {{email}}');
  });
});
