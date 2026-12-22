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
    ['**Lieu** : Paris', '**Lieu**~: Paris'],
    ['Pourquoi\u202F?', 'Pourquoi~?'],
  ])('keeps the marks of « %s » with their word', (text, expected) => {
    expect(spacing(text)).toBe(expected);
  });

  it.each([
    ['no space to change', 'Rendez-vous à 12:30 sur https://example.com/?a=1;b=2'],
    ['a directive of Markdown', 'Voir :intent-link[la suite]{payload=skills}'],
    ['an image of Markdown', 'Un robot ![Un robot](robot.png)'],
    ['an indented line', 'Une liste\n : a'],
  ])('leaves %s alone', (_name, text) => {
    expect(frenchSpacing(text)).toBe(text);
  });
});
