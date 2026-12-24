import { describe, expect, it } from 'vitest';

import { frenchSpacing } from './frenchSpacing';

describe('frenchSpacing', () => {
  it.each([
    ['Vraiment ?', 'Vraiment\u00A0?'],
    ['Oui !', 'Oui\u00A0!'],
    ['Quoi ?!', 'Quoi\u00A0?!'],
    ['un choix : deux ; trois', 'un choix\u00A0: deux\u00A0; trois'],
    ['30 % du temps', '30\u00A0% du temps'],
    ['le mot « robot » ici', 'le mot «\u00A0robot\u00A0» ici'],
  ])('should keep each mark on the line of its word in "%s"', (text, expected) => {
    expect(frenchSpacing(text)).toBe(expected);
  });

  it.each([
    ['starts with a mark, after a bold word', ' : Paris', '\u00A0: Paris'],
    ['ends with a mark, before a bold word', 'le mot « ', 'le mot «\u00A0'],
  ])('should keep the mark on the line when the text %s', (_case, text, expected) => {
    expect(frenchSpacing(text)).toBe(expected);
  });

  it('should replace a narrow space, which the font of the page does not draw', () => {
    expect(frenchSpacing('Pourquoi\u202F?')).toBe('Pourquoi\u00A0?');
  });

  it('should change nothing when no space stands beside a mark', () => {
    expect(frenchSpacing('À 12:30 sur https://example.com/?a=1;b=2, au café')).toBe(
      'À 12:30 sur https://example.com/?a=1;b=2, au café',
    );
  });
});
