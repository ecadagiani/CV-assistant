import { renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { useChatScroll } from './chatScrollContext';

describe('useChatScroll', () => {
  it('should refuse to run when there is no conversation around', () => {
    vi.spyOn(console, 'error').mockReturnValue(undefined); // React logs the error that it throws again

    expect(() => renderHook(() => useChatScroll())).toThrow('useChatScroll must be used within ChatScrollContext');
  });
});
