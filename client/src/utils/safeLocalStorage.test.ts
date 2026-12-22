import { afterEach, describe, expect, it, vi } from 'vitest';

import { safeLocalStorage } from './safeLocalStorage.ts';

function refuse(): never {
  throw new DOMException('Access is denied for this document.', 'SecurityError');
}

// before the setup of the tests clears the storage
afterEach(() => {
  vi.restoreAllMocks();
});

describe('safeLocalStorage', () => {
  it('reads, writes and removes a key of the local storage', () => {
    safeLocalStorage.setItem('key', 'value');
    expect(localStorage.getItem('key')).toBe('value');
    expect(safeLocalStorage.getItem('key')).toBe('value');

    safeLocalStorage.removeItem('key');
    expect(localStorage.getItem('key')).toBeNull();
    expect(safeLocalStorage.getItem('key')).toBeNull();
  });

  it.each([
    [
      'the access to the storage itself',
      () => {
        vi.spyOn(window, 'localStorage', 'get').mockImplementation(refuse);
      },
    ],
    [
      'each method of the storage',
      () => {
        for (const method of ['getItem', 'removeItem', 'setItem'] as const) {
          vi.spyOn(Storage.prototype, method).mockImplementation(refuse);
        }
      },
    ],
  ])('gives null and saves nothing when the browser refuses %s', (_name, blockStorage) => {
    blockStorage();

    expect(safeLocalStorage.getItem('key')).toBeNull();
    expect(() => {
      safeLocalStorage.setItem('key', 'value');
      safeLocalStorage.removeItem('key');
    }).not.toThrow();
  });

  it('keeps reading a full storage, where a write throws', () => {
    localStorage.setItem('key', 'saved');
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('The quota has been exceeded.', 'QuotaExceededError');
    });

    safeLocalStorage.setItem('key', 'value');

    expect(safeLocalStorage.getItem('key')).toBe('saved');
  });
});
