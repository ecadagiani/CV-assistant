import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { renderWithTheme } from '../../test/renderWithTheme.tsx';
import { jsonValue, referenceLinks } from './render.tsx';

const IDS = ['64b7f0c2a1b2c3d4e5f60718', '64b7f0c2a1b2c3d4e5f60719'];

describe('jsonValue', () => {
  it.each([[undefined], [[]]])('shows a dash for %j', (value) => {
    expect(jsonValue(value)).toBe('—');
  });

  it('shows a list as JSON', () => {
    renderWithTheme(<>{jsonValue([{ name: 'show_skills' }])}</>);

    expect(screen.getByText(/"show_skills"/)).toBeDefined();
  });
});

describe('referenceLinks', () => {
  it('links each document to its page, in the order given', () => {
    renderWithTheme(<>{referenceLinks('knowledges', IDS)}</>);

    const links = screen.getAllByRole('link');
    expect(links.map((link) => link.textContent)).toStrictEqual(IDS);
    expect(links.map((link) => link.getAttribute('href'))).toStrictEqual(IDS.map((id) => `#/knowledges/${id}`));
  });

  it.each([[undefined], [[]]])('shows a dash for %j', (ids) => {
    renderWithTheme(<>{referenceLinks('knowledges', ids)}</>);

    expect(screen.getByText('—')).toBeDefined();
  });
});
