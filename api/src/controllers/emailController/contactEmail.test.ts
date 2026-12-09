import { describe, expect, it } from 'vitest';

import { FRONT_URL } from '../../config/index.ts';
import { renderContactEmail } from './contactEmail.ts';

const contact = { body: 'Hello', email: 'visitor@example.test', name: 'Visitor', userId: 'user-1' };

describe('renderContactEmail', () => {
  it('shows who wrote, their message, a reply link and the link to their conversations', () => {
    const html = renderContactEmail(contact);

    expect(html).toContain('<strong>Visitor</strong> vous a envoyé un message');
    expect(html).toMatch(/<p[^>]*>\s*Hello\s*<\/p>/u);
    expect(html).toContain('href="mailto:visitor@example.test"');
    expect(html).toContain(
      `href="${FRONT_URL}?userId=&quot;user-1&quot;&amp;allConversations=true&amp;incognito=true"`,
    );
    expect(html).toContain('>visitor@example.test</a');
  });

  it('fills every placeholder of the template', () => {
    expect(renderContactEmail(contact)).not.toMatch(/\{\{\w+\}\}/u);
  });

  it('keeps one level of escaping for a field that validateUserMessage has already escaped', () => {
    const html = renderContactEmail({
      ...contact,
      body: 'a &lt;b&gt;lead&lt;/b&gt; &amp; l&#39;équipe',
      name: 'O&#39;Neil &lt;script&gt;',
    });

    expect(html).toContain('a &lt;b&gt;lead&lt;/b&gt; &amp; l&#39;équipe');
    expect(html).toContain('<strong>O&#39;Neil &lt;script&gt;</strong>');
  });

  it('escapes a raw value, so no field can add markup to the email', () => {
    const html = renderContactEmail({
      body: '<img src=x onerror=alert(1)>',
      email: '"><script>alert(1)</script>',
      name: '<b>Visitor</b>',
      userId: '"><script>',
    });

    expect(html).not.toContain('<img');
    expect(html).not.toContain('<script');
    expect(html).not.toContain('<b>');
    expect(html).toContain('href="mailto:&quot;&gt;&lt;script&gt;');
  });

  it('keeps the line breaks of the message', () => {
    const html = renderContactEmail({ ...contact, body: 'First line\n\nSecond paragraph' });

    expect(html).toContain('First line<br /><br />Second paragraph');
  });

  it('does not fill a placeholder that a visitor typed', () => {
    const html = renderContactEmail({ ...contact, body: 'my {{email}}', name: '{{body}}' });

    expect(html).toContain('my {{email}}');
    expect(html).toContain('<strong>{{body}}</strong>');
  });

  it('leaves the name and the address empty when the visitor gave none', () => {
    const html = renderContactEmail({ ...contact, email: undefined, name: undefined });

    expect(html).toContain('<strong></strong> vous a envoyé un message');
    expect(html).toContain('href="mailto:"');
  });
});
