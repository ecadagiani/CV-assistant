import { render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import Question from '.';

const SENT_ON = new Date(2026, 11, 7, 10, 30);

beforeEach(() => {
  vi.useFakeTimers({ now: new Date(2026, 11, 10), toFake: ['Date'] });
});

afterEach(() => {
  vi.useRealTimers();
});

describe('Question', () => {
  it('should be the title of the answer when the visitor asks something', () => {
    const content = { content: { text: 'Where is the harbor?' }, type: 'DEFAULT' } as const;

    render(<Question message={{ content, date: SENT_ON }} titleId="question" />);

    expect(screen.getByRole('heading', { level: 2, name: 'You: Where is the harbor?' })).toBeDefined();
  });

  it('should say who asks in the language of the page when the question has another one', () => {
    const content = { content: { text: 'Où est le port ?' }, language: 'fr', type: 'DEFAULT' } as const;

    render(<Question message={{ content, date: SENT_ON }} titleId="question" />);

    expect(screen.getByText('You:').lang).toBe('en');
  });

  it('should say nothing of its time when a screen reader reads the question', () => {
    const content = { content: { text: 'Where is the harbor?' }, type: 'DEFAULT' } as const;

    render(<Question message={{ content, date: SENT_ON }} titleId="question" />);

    expect(screen.getByText('Dec 7 at 10:30 AM').getAttribute('aria-hidden')).toBe('true');
  });

  it.each([
    { stored: 'as it was typed', text: 'Is <b>O\'Neil</b> & co "here"?' },
    { stored: 'escaped', text: 'Is &lt;b&gt;O&#39;Neil&lt;/b&gt; &amp; co &quot;here&quot;?' },
  ])('should show the HTML of the visitor as text when it is stored $stored', ({ text }) => {
    const content = { content: { text }, type: 'DEFAULT' } as const;

    render(<Question message={{ content, date: SENT_ON }} titleId="question" />);

    expect(screen.getByText('Is <b>O\'Neil</b> & co "here"?')).toBeDefined();
  });

  it('should show the signs of the visitor when they look like Markdown', () => {
    const content = { content: { text: '* [here](https://example.test) `now`' }, type: 'DEFAULT' } as const;

    render(<Question message={{ content, date: SENT_ON }} titleId="question" />);

    expect(screen.getByText('* [here](https://example.test) `now`')).toBeDefined();
  });

  it.each([{ type: 'DEFAULT' }, { content: {} }] as const)(
    'should show nothing when the history has lost its text: %j',
    (content) => {
      const { container } = render(<Question message={{ content, date: SENT_ON }} titleId="question" />);

      expect(container.textContent).toBe('');
    },
  );

  it('should show nothing when the visitor has only opened the conversation', () => {
    const content = { content: {}, type: 'INITIATE' } as const;

    const { container } = render(<Question message={{ content, date: SENT_ON }} titleId="question" />);

    expect(container.textContent).toBe('');
  });

  it('should name what the visitor sent when it is the contact form', () => {
    const content = {
      content: { body: 'Are you free in March?', email: 'sam@example.test', name: 'Sam' },
      type: 'CONTACT_SIMPLE_SEND',
    } as const;

    render(<Question message={{ content, date: SENT_ON }} titleId="question" />);

    expect(screen.getByRole('heading', { name: 'You: Message to Eden' })).toBeDefined();
  });

  it.each(['Sam, sam@example.test', 'Are you *free* in March?'])(
    'should show "%s" when the visitor wrote it in the contact form',
    (text) => {
      const content = {
        content: { body: 'Are you *free* in March?', email: 'sam@example.test', name: 'Sam' },
        type: 'CONTACT_SIMPLE_SEND',
      } as const;

      render(<Question message={{ content, date: SENT_ON }} titleId="question" />);

      expect(screen.getByText(text)).toBeDefined();
    },
  );

  it('should be named after the cancellation when the visitor cancels the contact form', () => {
    const content = { content: {}, type: 'CONTACT_SIMPLE_CANCEL' } as const;

    render(<Question message={{ content, date: SENT_ON }} titleId="question" />);

    expect(screen.getByRole('heading', { name: 'You: Cancel the message to Eden' })).toBeDefined();
  });
});
