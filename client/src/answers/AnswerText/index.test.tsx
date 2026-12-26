import { act, fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import i18n from 'src/i18n';
import { IntentLinkContext } from 'src/ui/Markdown/intentLinkContext';

import AnswerText from '.';

const DATE = new Date(2025, 11, 7, 10, 30);
const INTENT_LINK = 'See :intent-link[the boats]{input="Show the boats" payload=boats}';

describe('AnswerText', () => {
  it('should tell a screen reader who speaks', () => {
    const { container } = render(<AnswerText text="Three boats." />);

    expect(container.textContent).toBe('Assistant: Three boats.');
  });

  it('should keep the intent links of a prepared text', () => {
    render(
      <IntentLinkContext value={vi.fn()}>
        <AnswerText text={INTENT_LINK} />
      </IntentLinkContext>,
    );

    expect(screen.getByRole('button', { name: 'the boats' })).toBeDefined();
  });

  it('should turn the intent links of the AI into plain text', () => {
    render(
      <IntentLinkContext value={vi.fn()}>
        <AnswerText aiOrigin={{ date: DATE, isVerified: false }} text={INTENT_LINK} />
      </IntentLinkContext>,
    );

    expect(screen.queryByRole('button', { name: 'the boats' })).toBeNull();
    expect(screen.getByText('See the boats')).toBeDefined();
  });

  it('should show nothing before the first word of the AI', () => {
    const { container } = render(
      <AnswerText aiOrigin={{ date: DATE, isVerified: false }} isBeingWritten text={'\n'} />,
    );

    expect(container.innerHTML).toBe('');
  });

  describe('the mark of a text written by the AI', () => {
    it.each([
      { isVerified: false, name: 'Written by an AI' },
      { isVerified: true, name: 'Written by an AI, verified' },
    ])('should be "$name", folded, when isVerified is $isVerified', ({ isVerified, name }) => {
      render(<AnswerText aiOrigin={{ date: DATE, isVerified }} text="Three boats." />);

      expect(screen.getByRole('button', { expanded: false, name })).toBeDefined();
    });

    it.each([
      { isVerified: false, meaning: /^Eden does not guarantee .+ Dec 7, 2025 at 10:30 AM$/ },
      { isVerified: true, meaning: /^Eden has checked this answer\. Dec 7, 2025 at 10:30 AM$/ },
    ])('should unfold its meaning and the date when isVerified is $isVerified', ({ isVerified, meaning }) => {
      render(<AnswerText aiOrigin={{ date: DATE, isVerified }} text="Three boats." />);

      fireEvent.click(screen.getByRole('button'));

      expect(screen.getByText(meaning).hidden).toBe(false);
      expect(screen.getByRole('button', { expanded: true })).toBeDefined();
    });

    it('should fold its meaning again when it is pressed twice', () => {
      render(<AnswerText aiOrigin={{ date: DATE, isVerified: true }} text="Three boats." />);
      fireEvent.click(screen.getByRole('button'));

      fireEvent.click(screen.getByRole('button'));

      expect(screen.getByText(/^Eden has checked this answer/).hidden).toBe(true);
    });
  });

  describe('the language of a text', () => {
    it("should be the page's when the text exists in both languages", async () => {
      await act(() => i18n.changeLanguage('fr'));
      const { container } = render(<AnswerText text={{ en: 'A harbor.', fr: 'Un port.' }} />);

      expect(container.querySelector('[lang="fr"]')?.textContent).toBe('Assistant\u00A0: Un port.');
    });

    it("should be its question's when the text comes in one language", () => {
      // the exchange of a question asked in French
      render(
        <section lang="fr">
          <AnswerText text="Un port." />
        </section>,
      );

      expect(screen.getByText('Un port.').closest('[lang]')?.getAttribute('lang')).toBe('fr');
    });

    it.each(['Assistant:', 'Written by an AI, verified', 'Eden has checked this answer. Dec 7, 2025 at 10:30 AM'])(
      'should stay the one of the page for "%s" when the question is in another language',
      (words) => {
        render(
          <section lang="fr">
            <AnswerText aiOrigin={{ date: DATE, isVerified: true }} text="Un port." />
          </section>,
        );

        expect(screen.getByText(words).closest('[lang]')?.getAttribute('lang')).toBe('en');
      },
    );
  });
});
