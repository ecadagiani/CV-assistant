import { describe, expect, it } from 'vitest';

import { frenchSpacing } from './frenchSpacing.ts';

/** Shows a no-break space as `~`, to see it in the tests. */
const spacing = (text: string) => frenchSpacing(text).replaceAll('\u00A0', '~');

describe('frenchSpacing', () => {
  it.each([
    ['Vraiment ?', 'Vraiment~?'],
    ['Oui !', 'Oui~!'],
    ['Quoi ?!', 'Quoi~?!'],
    ['un choix : deux ; trois', 'un choix~: deux~; trois'],
    ['30 % du temps', '30~% du temps'],
    ['le mot « robot » ici', 'le mot «~robot~» ici'],
    ['Pourquoi\u202F?', 'Pourquoi~?'],
  ])('keeps the marks of « %s » with their word', (text, expected) => {
    expect(spacing(text)).toBe(expected);
  });

  it.each([
    ['after a bold word', ' : Paris', '~: Paris'],
    ['before a bold word', 'le mot « ', 'le mot «~'],
  ])('keeps the mark of a text cut %s', (_name, text, expected) => {
    expect(spacing(text)).toBe(expected);
  });

  it('changes nothing where no space stands beside a mark', () => {
    const text = 'Rendez-vous à 12:30 sur https://example.com/?a=1;b=2, au café';
    expect(frenchSpacing(text)).toBe(text);
  });
});
