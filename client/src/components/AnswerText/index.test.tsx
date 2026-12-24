import { act, fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import i18n from '../../i18n/index.ts';
import { IntentLinkContext } from '../Markdown/intentLinkContext.ts';
import AnswerText from './index.tsx';

const DATE = new Date(2025, 11, 7, 10, 30);
const INTENT_LINK = 'See :intent-link[the boats]{input="Show the boats" payload=boats}';

const renderAnswer = (props: Omit<Parameters<typeof AnswerText>[0], 'text'>, text = INTENT_LINK) =>
  render(
    <IntentLinkContext value={vi.fn()}>
      <AnswerText text={text} {...props} />
    </IntentLinkContext>,
  ).container;

describe('AnswerText', () => {
  it('says who speaks to a screen reader, and carries nothing else for a prepared text', () => {
    const container = renderAnswer({});
    expect(container.textContent).toBe('Assistant: See the boats');
    expect(screen.getByRole('button').textContent).toBe('the boats');
  });

  it('renders the intent links of the AI as plain text', () => {
    renderAnswer({ aiOrigin: { date: DATE, isVerified: false } });
    expect(screen.queryByRole('button', { name: 'the boats' })).toBeNull();
    expect(screen.getByText('See the boats').tagName).toBe('P');
  });

  it.each([
    [false, 'Written by an AI', /^Eden does not guarantee .* Dec 7, 2025 at 10:30 AM$/],
    [true, 'Written by an AI, verified', /^Eden has checked this answer\. Dec 7, 2025 at 10:30 AM$/],
  ])('says that the AI wrote it, and unfolds what it means and when (verified: %s)', (isVerified, name, text) => {
    renderAnswer({ aiOrigin: { date: DATE, isVerified } });
    const origin = screen.getByRole('button', { name });
    const explanation = screen.getByText(text);
    expect(origin.getAttribute('aria-expanded')).toBe('false');
    expect(origin.getAttribute('aria-controls')).toBe(explanation.id);
    expect(explanation.hidden).toBe(true);

    fireEvent.click(origin);
    expect(origin.getAttribute('aria-expanded')).toBe('true');
    expect(explanation.hidden).toBe(false);

    fireEvent.click(origin);
    expect(explanation.hidden).toBe(true);
  });

  it('shows nothing before the first word of the AI', () => {
    expect(renderAnswer({ aiOrigin: { date: DATE, isVerified: false }, isBeingWritten: true }, '\n').innerHTML).toBe(
      '',
    );
  });

  it('gives the language of the page to a text that follows it', () => {
    const { container } = render(<AnswerText text={{ en: 'A harbor.', fr: 'Un port.' }} />);
    expect(container.querySelector('[lang="en"]')?.textContent).toBe('Assistant: A harbor.');
  });

  it('gives the language of the page to the words around a text, which has the one of its question', () => {
    const container = renderAnswer({ aiOrigin: { date: DATE, isVerified: true } }, 'Un port.');
    expect([...container.querySelectorAll('[lang="en"]')].map(({ textContent }) => textContent)).toStrictEqual([
      'Assistant: ',
      'Written by an AI, verified',
      'Eden has checked this answer. Dec 7, 2025 at 10:30 AM',
    ]);
  });

  it('speaks French', async () => {
    await act(() => i18n.changeLanguage('fr'));
    const container = renderAnswer({ aiOrigin: { date: DATE, isVerified: true } }, 'Voici un port.');
    expect(container.textContent).toMatch(/^Assistant\u00A0: Voici un port\./);
    expect(screen.getByRole('button', { name: 'Réponse d’une IA, vérifiée' })).toBeDefined();
    expect(screen.getByText(/7 déc\. 2025 à 10:30$/)).toBeDefined();
  });
});
