import { describe, expect, it } from 'vitest';

import { headPalette } from './headPalettes';

describe('headPalette', () => {
  it.each([
    { isSide: true, place: 'beside', room: '#44464c', roomShade: '#15161a', scheme: 'dark' },
    { isSide: true, place: 'beside', room: '#e4e5e7', roomShade: '#b4b7bb', scheme: 'light' },
    { isSide: false, place: 'above', room: '#35363a', roomShade: '#101113', scheme: 'dark' },
    { isSide: false, place: 'above', room: '#e4e5e7', roomShade: '#bcbfc3', scheme: 'light' },
  ] as const)(
    'should paint the room in $room and $roomShade when the head is $place the text, in $scheme',
    ({ isSide, room, roomShade, scheme }) => {
      expect(headPalette({ isDimmed: false, isSide, scheme })).toMatchObject({ room, roomShade });
    },
  );

  it.each([
    { head: '#ece9e2', headShade: '#1a1a1e', isDimmed: false, line: '#08080a', scheme: 'dark' },
    { head: '#989897', headShade: '#2f3035', isDimmed: true, line: '#26272b', scheme: 'dark' },
    { head: '#ffffff', headShade: '#3e4249', isDimmed: false, line: '#2b2e33', scheme: 'light' },
    { head: '#f4f5f6', headShade: '#a3a6ac', isDimmed: true, line: '#8f9298', scheme: 'light' },
  ] as const)(
    'should paint the head in $head and $headShade when it is dimmed ($isDimmed), in $scheme',
    ({ isDimmed, scheme, ...drawing }) => {
      expect(headPalette({ isDimmed, isSide: true, scheme })).toMatchObject(drawing);
    },
  );

  it.each([
    { accent: '#ff2a1f', room: '#44464c', scheme: 'dark' },
    { accent: '#c4140a', room: '#e4e5e7', scheme: 'light' },
  ] as const)('should keep its red and its room when the head is dimmed, in $scheme', ({ scheme, ...kept }) => {
    expect(headPalette({ isDimmed: true, isSide: true, scheme })).toMatchObject(kept);
  });
});
