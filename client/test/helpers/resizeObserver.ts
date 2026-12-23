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

const connectedObservers = () => observers.filter(({ disconnected }) => !disconnected);

const setBox = (element: Element, box: DOMRectInit) =>
  vi.spyOn(element, 'getBoundingClientRect').mockReturnValue(DOMRect.fromRect(box));

/**
 * Notifies the observers of an element that are still connected, or all of them without one, in the order of the browser:
 * the first created comes first. For a test that gives the sizes by itself.
 */
export function notifyResize(resized?: Element): void {
  act(() => {
    for (const observer of connectedObservers())
      if (!resized || observer.elements.includes(resized)) observer.callback([], observer as unknown as ResizeObserver);
  });
}

/** Gives every observed element this size, and notifies the observers that are still connected. */
export function resize(size: { height?: number; width?: number }): void {
  for (const element of connectedObservers().flatMap(({ elements }) => elements)) setBox(element, size);
  notifyResize();
}

/** Gives one element this box, and notifies the observers that watch it. */
export function resizeElement(element: Element, box: DOMRectInit): void {
  setBox(element, box);
  notifyResize(element);
}

/** Whether every observer created since stubResizeObserver() is disconnected. */
export function allObserversDisconnected(): boolean {
  return observers.length > 0 && observers.every(({ disconnected }) => disconnected);
}
