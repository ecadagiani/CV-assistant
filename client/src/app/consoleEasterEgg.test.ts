import { describe, expect, it, vi } from 'vitest';

import { installConsoleEasterEgg } from './consoleEasterEgg';

describe('installConsoleEasterEgg', () => {
  it('should open the video when the visitor calls for the secret token in the console', () => {
    vi.spyOn(console, 'log').mockReturnValue();
    vi.stubGlobal('location', { href: '' });
    installConsoleEasterEgg();

    (window as unknown as { getSecretDatabaseToken: () => void }).getSecretDatabaseToken();

    expect(window.location.href).toBe('https://www.youtube.com/watch?v=dQw4w9WgXcQ');
  });
});
