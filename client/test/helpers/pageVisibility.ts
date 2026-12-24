/** The visibility of the page, which jsdom never changes by itself. */
import { vi } from 'vitest';

export function setPageHidden(isHidden: boolean): void {
  vi.spyOn(document, 'hidden', 'get').mockReturnValue(isHidden);
  document.dispatchEvent(new Event('visibilitychange'));
}
