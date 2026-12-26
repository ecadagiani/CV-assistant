import { afterEach, describe, expect, it, vi } from 'vitest';

import { safeLocalStorage } from './safeLocalStorage';

const REFUSAL = new DOMException('Access is denied for this document.', 'SecurityError');

// before test/setup.ts clears the storage
afterEach(() => {
  vi.restoreAllMocks();
});

describe('safeLocalStorage', () => {
  it('should write in the storage of the browser', () => {
    safeLocalStorage.setItem('key', 'value');

    expect(localStorage.getItem('key')).toBe('value');
  });

  it('should read the storage of the browser', () => {
    localStorage.setItem('key', 'value');

    expect(safeLocalStorage.getItem('key')).toBe('value');
  });

  it('should remove a key from the storage of the browser', () => {
    localStorage.setItem('key', 'value');

    safeLocalStorage.removeItem('key');

    expect(localStorage.getItem('key')).toBeNull();
  });

  it('should read null when the browser refuses the storage', () => {
    vi.spyOn(window, 'localStorage', 'get').mockThrow(REFUSAL);

    expect(safeLocalStorage.getItem('key')).toBeNull();
  });

  it('should not throw when the browser refuses a write', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockThrow(REFUSAL);

    expect(() => {
      safeLocalStorage.setItem('key', 'value');
    }).not.toThrow();
  });

  it('should not throw when the browser refuses to remove a key', () => {
    vi.spyOn(Storage.prototype, 'removeItem').mockThrow(REFUSAL);

    expect(() => {
      safeLocalStorage.removeItem('key');
    }).not.toThrow();
  });
});
