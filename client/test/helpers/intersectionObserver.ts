/**
 * The IntersectionObserver, which jsdom does not have: without a layout nothing enters the view, until the test says
 * so. test/setup.ts installs it.
 */
import { act } from '@testing-library/react';

const observers = new Set<FakeIntersectionObserver>();

export class FakeIntersectionObserver {
  private readonly callback: IntersectionObserverCallback;
  private readonly elements = new Set<Element>();

  constructor(callback: IntersectionObserverCallback) {
    this.callback = callback;
    observers.add(this);
  }

  disconnect(): void {
    observers.delete(this);
  }

  notify(element: Element, isIntersecting: boolean): void {
    if (!this.elements.has(element)) return;
    const entry = { isIntersecting, target: element } as unknown as IntersectionObserverEntry;
    this.callback([entry], this as unknown as IntersectionObserver);
  }

  observe(element: Element): void {
    this.elements.add(element);
  }

  unobserve(element: Element): void {
    this.elements.delete(element);
  }
}

/** Tells the observers of an element that it entered the view, or left it. */
export function setInView(element: Element, isInView: boolean): void {
  act(() => {
    for (const observer of observers) observer.notify(element, isInView);
  });
}
