/**
 * Runs an access to the local storage, and gives null when it throws: a browser that blocks site data throws a
 * SecurityError on `window.localStorage` itself, and a full storage a QuotaExceededError on a write.
 */
function tryStorage<Result>(access: (storage: Storage) => Result): null | Result {
  try {
    return access(window.localStorage);
  } catch {
    return null;
  }
}

/** The local storage, without its errors: where it is not usable, nothing is saved and every key reads as null. */
export const safeLocalStorage = {
  getItem: (key: string): null | string => tryStorage((storage) => storage.getItem(key)),
  removeItem: (key: string): void => {
    tryStorage((storage) => {
      storage.removeItem(key);
    });
  },
  setItem: (key: string, value: string): void => {
    tryStorage((storage) => {
      storage.setItem(key, value);
    });
  },
};
