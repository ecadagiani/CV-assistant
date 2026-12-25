import { act, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import i18n from 'src/i18n';

import Markdown from '.';

describe('Markdown', () => {
  it('should follow the language of the page', async () => {
    render(<Markdown text={{ en: 'Hello', fr: 'Bonjour' }} />);

    await act(() => i18n.changeLanguage('fr'));

    expect(screen.getByText('Bonjour')).toBeDefined();
  });

  it.each([
    { shown: '<b>Hello</b>', text: '<b>Hello</b>', what: 'HTML' },
    { shown: 'A boat', text: '![A boat](https://example.test/boat.png)', what: 'the description of a picture' },
    { shown: '| red |', text: '| red |', what: 'pipes that make no table' },
  ])('should show $what as text', ({ shown, text }) => {
    render(<Markdown text={text} />);

    expect(screen.getByText(shown).tagName).toBe('P');
  });

  it('should keep a French mark on the line of its word', () => {
    const { container } = render(<Markdown text="**Alex** : un « marin » ?" />);

    expect(container.textContent).toBe('Alex\u00A0: un «\u00A0marin\u00A0»\u00A0?');
  });

  it('should leave the spaces of inline code as they are', () => {
    const { container } = render(<Markdown text="Voir `a ? b : c`" />);

    expect(container.textContent).toBe('Voir a ? b : c');
  });

  describe('the titles of a text', () => {
    it.each([
      {
        expected: ['H3 Harbors', 'H4 Boats', 'H5 Sails', 'H4 Buoys'],
        text: '# Harbors\n\n## Boats\n\n### Sails\n\n## Buoys',
        when: 'starts from the first level',
      },
      { expected: ['H3 Harbors', 'H4 Boats'], text: '#### Harbors\n\n###### Boats', when: 'skips levels' },
      { expected: ['H4 Boats', 'H3 Harbors'], text: '## Boats\n\n# Harbors', when: 'ends with its highest title' },
      {
        expected: ['H4 Harbors', 'H3 Boats'],
        text: '> ### Harbors\n\n- # Boats',
        when: 'has them in a quote or a list',
      },
      {
        expected: ['H3 1', 'H4 2', 'H5 3', 'H6 4', 'H6 5', 'H6 6'],
        text: '# 1\n\n## 2\n\n### 3\n\n#### 4\n\n##### 5\n\n###### 6',
        when: 'uses more levels than the page has left',
      },
    ])('should come under the question without a gap when the text $when', ({ expected, text }) => {
      render(<Markdown text={text} />);

      const titles = screen.getAllByRole('heading');
      expect(titles.map(({ tagName, textContent }) => `${tagName} ${textContent}`)).toStrictEqual(expected);
    });

    it('should keep the depth that their author chose, for their size', () => {
      render(<Markdown text="## Boats" />);

      expect(screen.getByRole('heading', { level: 3 }).dataset['depth']).toBe('2');
    });
  });

  describe('a text that is being written', () => {
    it('should wait for the first row of a table before it shows the table', () => {
      const { container } = render(<Markdown isBeingWritten text={'The boats:\n\n| Boat | Sails |\n|---|---|'} />);

      expect(container.textContent).toBe('The boats:');
    });

    // Safari scrolls the page when a node is removed from the line being read
    it('should keep the nodes of a line when the next one comes', () => {
      const { rerender } = render(<Markdown isBeingWritten text="The harbor" />);
      const line = screen.getByText('The harbor');
      const words = line.firstChild;

      rerender(<Markdown isBeingWritten text={'The harbor is open.\n\nThe boats'} />);

      expect(screen.getByText('The harbor is open.')).toBe(line);
      expect(line.childNodes).toHaveLength(1);
      expect(line.firstChild).toBe(words);
    });

    it('should keep its elements when it ends', () => {
      const { rerender } = render(<Markdown isBeingWritten text={'The boats:\n\n- red'} />);
      const item = screen.getByRole('listitem');

      rerender(<Markdown text={'The boats:\n\n- red\n- blue'} />);

      expect(screen.getAllByRole('listitem')[0]).toBe(item);
    });

    it('should lose the mark of its last line when it ends', () => {
      const { container, rerender } = render(<Markdown isBeingWritten text="The" />);

      rerender(<Markdown text="The end." />);

      expect(container.querySelector('[data-last-line]')).toBeNull();
    });
  });
});
