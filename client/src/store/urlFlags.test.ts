import { createStore } from 'jotai';
import { describe, expect, it } from 'vitest';

import { isReadOnlyState, readUrlFlag, showAllConversationsState } from './urlFlags';

describe('readUrlFlag', () => {
  it.each(['?incognito=true', '?incognito=TRUE', '?incognito=1', '?incognito=yes', '?incognito=banana'])(
    'should turn the flag on when the link holds %s',
    (search) => {
      expect(readUrlFlag(search, 'incognito')).toBe(true);
    },
  );

  it.each([
    '',
    '?incognito=',
    '?incognito=%20',
    '?incognito=false',
    '?incognito=False',
    '?incognito=0',
    '?incognito=no',
    '?incognito=null',
    '?incognito=off',
    '?allConversations=true',
  ])('should leave the flag off when the link holds %j', (search) => {
    expect(readUrlFlag(search, 'incognito')).toBe(false);
  });
});

describe('isReadOnlyState', () => {
  it('should be on when the link asks for the incognito mode', () => {
    window.history.replaceState(null, '', '/?incognito=true');

    expect(createStore().get(isReadOnlyState)).toBe(true);
  });
});

describe('showAllConversationsState', () => {
  it('should be on when the link asks for all the conversations', () => {
    window.history.replaceState(null, '', '/?allConversations=true');

    expect(createStore().get(showAllConversationsState)).toBe(true);
  });
});
