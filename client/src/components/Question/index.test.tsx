import { render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { HistoryUserMessage } from '@cv-assistant/contract/payloads.ts';

import { USER_MESSAGE_TYPE } from '../../constants/index.ts';
import Question from './index.tsx';

const DATE = new Date(2026, 11, 7, 10, 30);

const renderQuestion = (content: HistoryUserMessage, showConversationStart = false) =>
  render(
    <Question message={{ content, date: DATE }} showConversationStart={showConversationStart} titleId="question" />,
  ).container;

const asked = (text: string): HistoryUserMessage => ({ content: { text }, type: USER_MESSAGE_TYPE.DEFAULT });

beforeEach(() => {
  vi.useFakeTimers({ now: new Date(2026, 11, 10), toFake: ['Date'] });
});
afterEach(() => {
  vi.useRealTimers();
});

describe('Question', () => {
  it('is the title of its answer, and says who asked to a screen reader', () => {
    renderQuestion(asked('Where is the harbor?'));
    const title = screen.getByRole('heading', { level: 2, name: 'You: Where is the harbor?' });
    expect(title.id).toBe('question');
    // the exchange around it can be in the other language
    expect(screen.getByText('You:').lang).toBe('en');
  });

  it('holds the time it was sent, without reading it aloud', () => {
    renderQuestion(asked('Where is the harbor?'));
    expect(screen.getByText('Dec 7 at 10:30 AM').getAttribute('aria-hidden')).toBe('true');
  });

  it.each([
    ['as typed', "Is <b>O'Neil</b> & co <img src=x onerror=alert(1)> here?"],
    // the API used to escape the text before it stored it
    [
      'escaped, in a message of an old conversation',
      'Is &lt;b&gt;O&#39;Neil&lt;/b&gt; &amp; co &lt;img src=x onerror=alert(1)&gt; here?',
    ],
  ])('shows the HTML that a visitor typed as text, stored %s', (_label, text) => {
    const container = renderQuestion(asked(text));
    expect(screen.getByRole('heading').textContent).toContain(
      "Is <b>O'Neil</b> & co <img src=x onerror=alert(1)> here?",
    );
    expect(container.querySelector('b, img')).toBeNull();
  });

  it('shows the signs and the lines of the visitor as they typed them, not as Markdown', () => {
    const container = renderQuestion(asked('# One\n* two : [here](https://example.test) `three`'));
    expect(screen.getByText(/# One\s\* two : \[here\]\(https:\/\/example\.test\) `three`/)).toBeDefined();
    expect(container.querySelector('a, code, li')).toBeNull();
  });

  it.each([{ type: USER_MESSAGE_TYPE.DEFAULT }, { content: {} }])(
    'shows nothing for a message stored without its text: %j',
    (content) => {
      expect(renderQuestion(content).textContent).toBe('');
    },
  );
});

describe('Question, for the contact form', () => {
  it('shows what was sent under its title', () => {
    renderQuestion({
      content: { body: 'Are you *free*?\nIn March.', email: 'sam@example.test', name: 'Sam' },
      type: USER_MESSAGE_TYPE.CONTACT_SIMPLE_SEND,
    });

    expect(screen.getByRole('heading', { name: 'You: Message to Eden' })).toBeDefined();
    expect(screen.getByText('Sam, sam@example.test')).toBeDefined();
    expect(screen.getByText(/Are you \*free\*\?\sIn March\./)).toBeDefined();
  });

  it('says that the message was cancelled', () => {
    renderQuestion({ content: {}, type: USER_MESSAGE_TYPE.CONTACT_SIMPLE_CANCEL });
    expect(screen.getByRole('heading', { name: 'You: Cancel the message to Eden' })).toBeDefined();
  });
});

describe('Question, at the start of a conversation', () => {
  it('draws a line with its date between two conversations, and nothing in a single one', () => {
    expect(renderQuestion({ type: USER_MESSAGE_TYPE.INITIATE }).textContent).toBe('');

    renderQuestion({ type: USER_MESSAGE_TYPE.INITIATE }, true);
    const separator = screen.getByRole('separator', { name: 'December 7, 2026, 10:30 AM' });
    // the exchange around it can be in the other language
    expect(separator.lang).toBe('en');
    expect(screen.queryByRole('heading')).toBeNull();
  });
});
