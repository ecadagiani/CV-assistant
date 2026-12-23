/** What the elements of a text become. The intent links are in index.test.tsx. */
import { act, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import i18n from '../../i18n/index.ts';
import Markdown from './index.tsx';

const renderText = (text: string) => render(<Markdown text={text} />).container;

describe('the titles of a text', () => {
  const levels = (text: string) => {
    renderText(text);
    return screen.getAllByRole('heading').map(({ tagName, textContent }) => `${tagName} ${textContent}`);
  };

  it.each([
    ['# Harbors\n\n## Boats\n\n### Sails\n\n## Buoys', ['H3 Harbors', 'H4 Boats', 'H5 Sails', 'H4 Buoys']],
    // the author starts low, skips a level, or comes back above the first title
    ['#### Harbors\n\n###### Boats', ['H3 Harbors', 'H4 Boats']],
    ['## Boats\n\n# Harbors', ['H4 Boats', 'H3 Harbors']],
    ['> ### Harbors\n\n- # Boats', ['H4 Harbors', 'H3 Boats']],
    ['# 1\n\n## 2\n\n### 3\n\n#### 4\n\n##### 5\n\n###### 6', ['H3 1', 'H4 2', 'H5 3', 'H6 4', 'H6 5', 'H6 6']],
  ])('take their level by rank, under the question: %j', (text, expected) => {
    expect(levels(text)).toStrictEqual(expected);
  });

  it('keep the size that their author chose, whatever their level', () => {
    renderText('## Boats');
    expect(screen.getByRole('heading', { level: 3 }).dataset['depth']).toBe('2');
  });
});

describe('the links of a text', () => {
  it('open another site in a new tab, and say it', () => {
    renderText('See [the map](https://example.test/map).');
    const link = screen.getByRole('link', { name: 'the map (new tab)' });
    expect(link.getAttribute('target')).toBe('_blank');
    expect(link.getAttribute('rel')).toBe('noopener');
  });

  it('write to an address in place', () => {
    renderText('Write to [Alex](mailto:alex@example.test).');
    expect(screen.getByRole('link', { name: 'Alex' }).getAttribute('target')).toBeNull();
  });

  it('are plain text when their address runs a script', () => {
    const container = renderText('[here](javascript:alert(1)) or <javascript:alert(1)>');
    expect(container.querySelector('a')).toBeNull();
    expect(container.textContent).toBe('here or javascript:alert(1)');
  });
});

describe('Markdown', () => {
  it('keeps the numbers of an ordered list, and nests its lists', () => {
    renderText('3. Boats\n   - sails\n4. Buoys');
    const [ordered, nested] = screen.getAllByRole('list');
    expect(ordered?.getAttribute('start')).toBe('3');
    expect(nested?.closest('li')?.textContent).toContain('Boats');
  });

  it('gives the lines of code a name and the focus, to scroll them with the keyboard', () => {
    renderText('Run `npm test`:\n\n```\nconst boat = "red";\n```');
    const block = screen.getByRole('group', { name: 'Code' });
    expect(block.tabIndex).toBe(0);
    expect(block.textContent).toBe('const boat = "red";\n');
    expect(screen.getByText('npm test').tagName).toBe('CODE');
  });

  it('shows neither the HTML of a text nor its pictures, whose address could be anything', () => {
    const container = renderText('<b>Hello</b> ![a boat](https://example.test/boat.png) <img src=x>');
    expect(container.querySelector('b, img')).toBeNull();
    expect(container.textContent).toBe('<b>Hello</b> a boat <img src=x>');
  });

  it('keeps the French marks with their word, but in code', () => {
    const container = renderText('**Alex** : un « marin » ? Voir `a ? b : c`, 12:30.\n\n```\na ? b : c\n```');
    expect(container.textContent.replaceAll('\u00A0', '~')).toBe(
      'Alex~: un «~marin~»~? Voir a ? b : c, 12:30.\na ? b : c\n',
    );
  });

  it('says in French where a link opens', async () => {
    await act(() => i18n.changeLanguage('fr'));
    renderText('[la carte](https://example.test/map)');
    expect(screen.getByRole('link', { name: 'la carte (nouvel onglet)' })).toBeDefined();
  });
});
