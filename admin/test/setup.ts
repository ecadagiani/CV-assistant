/**
 * Runs before every test file: each test starts on a blank page, and jsdom gets the browser APIs that Mantine
 * calls and jsdom lacks.
 */
import { cleanup } from '@testing-library/react';
import { afterEach, vi } from 'vitest';

afterEach(() => {
  cleanup();
});

// the color scheme and the responsive props of Mantine read media queries
Object.defineProperty(window, 'matchMedia', {
  value: vi.fn((query: string) => ({
    addEventListener: vi.fn(),
    addListener: vi.fn(),
    dispatchEvent: vi.fn(),
    matches: false,
    media: query,
    onchange: null,
    removeEventListener: vi.fn(),
    removeListener: vi.fn(),
  })),
  writable: true,
});

// SegmentedControl and ScrollArea measure their elements
window.ResizeObserver = class {
  disconnect = vi.fn();
  observe = vi.fn();
  unobserve = vi.fn();
};

// the autosize Textarea measures again once the fonts are loaded
Object.defineProperty(document, 'fonts', {
  value: { addEventListener: vi.fn(), removeEventListener: vi.fn() },
});
