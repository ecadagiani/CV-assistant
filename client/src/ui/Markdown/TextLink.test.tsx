import { act, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import i18n from 'src/i18n';

import Markdown from '.';

describe('TextLink', () => {
  it('should open another site in a new tab', () => {
    render(<Markdown text="[The map](https://example.test/map)" />);

    expect(screen.getByRole<HTMLAnchorElement>('link').target).toBe('_blank');
  });

  it.each([
    { language: 'en', name: 'The map (new tab)' },
    { language: 'fr', name: 'The map (nouvel onglet)' },
  ])('should be named "$name", for a screen reader, when the page is in $language', async ({ language, name }) => {
    await act(() => i18n.changeLanguage(language));

    render(<Markdown text="[The map](https://example.test/map)" />);

    expect(screen.getByRole('link', { name })).toBeDefined();
  });

  it('should open no tab when it leads to an email address', () => {
    render(<Markdown text="[Alex](mailto:alex@example.test)" />);

    expect(screen.getByRole<HTMLAnchorElement>('link', { name: 'Alex' }).target).toBe('');
  });

  it('should be plain text when its address runs a script', () => {
    render(<Markdown text="[Here](javascript:alert(1))" />);

    expect(screen.getByText('Here').tagName).toBe('P');
  });
});
