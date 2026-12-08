/**
 * A ResizeObserver that the test drives, in place of the no-op one of test/setup.ts: resize() gives every observed
 * element the size passed, as jsdom has no layout, and calls the callbacks.
 */
import { act } from '@testing-library/react';
import { vi } from 'vitest';

type Observer = { callback: ResizeObserverCallback; disconnected: boolean; elements: Element[] };

const observers: Observer[] = [];

class FakeResizeObserver {
  private readonly observer: Observer;

  constructor(callback: ResizeObserverCallback) {
    this.observer = { callback, disconnected: false, elements: [] };
    observers.push(this.observer);
  }

  disconnect(): void {
    this.observer.disconnected = true;
  }

  observe(element: Element): void {
    this.observer.elements.push(element);
  }

  unobserve(): void {
    /* not used by the client */
  }
}

/** Installs the fake observer, for the rest of the test file, and forgets the observers of the previous tests. */
export function stubResizeObserver(): void {
  observers.length = 0;
  vi.stubGlobal('ResizeObserver', FakeResizeObserver);
}

/** Gives every observed element this size, and notifies the observers that are still connected. */
export function resize(size: { height?: number; width?: number }): void {
  act(() => {
    for (const observer of observers.filter(({ disconnected }) => !disconnected)) {
      for (const element of observer.elements) {
        vi.spyOn(element, 'getBoundingClientRect').mockReturnValue(
          DOMRect.fromRect({ height: size.height ?? 0, width: size.width ?? 0 }),
        );
      }
      observer.callback([], observer as unknown as ResizeObserver);
    }
  });
}

/** Whether every observer created since stubResizeObserver() is disconnected. */
export function allObserversDisconnected(): boolean {
  return observers.length > 0 && observers.every(({ disconnected }) => disconnected);
}
