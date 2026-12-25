import { describe, expect, it } from 'vitest';

import { caretPoint } from './caret';

/** A line holds twenty characters, 8 px each. */
const FIELD = { fontSize: 16, height: 54, width: 165, x: 100, y: 700 };

describe('caretPoint', () => {
  it.each([
    { text: '', x: 100 },
    { text: 'Who is', x: 148 },
    { text: 'Where does Alex live', x: 260 },
    { text: 'Hello,\nwho', x: 124 },
  ])('should be at $x px when the line holds "$text"', ({ text, x }) => {
    expect(caretPoint(FIELD, text).x).toBe(x);
  });

  it.each([
    { text: 'Where does Alex live now', x: 124 },
    { text: 'Where does Alex lived', x: 140 },
    { text: 'Is Alex really well-known', x: 140 },
    { text: 'https://alex.example/robots/99', x: 180 },
    { text: 'See https://alex.example/robots/99', x: 180 },
  ])('should be at $x px of the next line when "$text" is too long for one', ({ text, x }) => {
    expect(caretPoint(FIELD, text).x).toBe(x);
  });

  it('should stay at the end of the line when a space comes after a full one', () => {
    expect(caretPoint(FIELD, 'Where does Alex live ').x).toBe(260);
  });

  it.each([
    { height: 54, y: 730 },
    { height: 78, y: 754 },
  ])('should be on the last line when the field is $height px tall', ({ height, y }) => {
    expect(caretPoint({ ...FIELD, height }, 'Who is').y).toBe(y);
  });
});
