import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { useRoute } from './useRoute';

describe('useRoute', () => {
  it('should give the new route when the hash changes', () => {
    const { result } = renderHook(useRoute);

    act(() => {
      window.location.hash = '#/bans/new';
      window.dispatchEvent(new HashChangeEvent('hashchange'));
    });

    expect(result.current).toStrictEqual({ collection: 'bans', page: 'new' });
  });
});
