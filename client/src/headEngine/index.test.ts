/** What the head draws is checked in a real browser (e2e/head*.spec.ts). Here: when the engine asks for an image. */
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { createHead } from '.';
import { HEAD_INPUT } from '../../test/helpers/headInput';
import { createWebglRenderer } from './rendering/webgl';
import { createResolution } from './resolution';

vi.mock('./rendering/webgl', () => ({ createWebglRenderer: vi.fn() }));
vi.mock('./resolution', () => ({ createResolution: vi.fn() }));

const FAST = { hasGivenUp: () => false, measure: vi.fn(), scaleOn: () => 2 };
const TOO_SLOW = { ...FAST, hasGivenUp: () => true };

beforeEach(() => {
  vi.useFakeTimers();
  vi.mocked(createResolution).mockReturnValue(FAST);
  // jsdom has no layout, and no graphics
  vi.spyOn(Element.prototype, 'clientHeight', 'get').mockReturnValue(900);
  vi.spyOn(Element.prototype, 'clientWidth', 'get').mockReturnValue(1440);
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
});

afterEach(() => {
  vi.useRealTimers();
});

it('should draw nothing when the page has said nothing yet', async () => {
  const draw = vi.fn();
  vi.mocked(createWebglRenderer).mockResolvedValue({ dispose: vi.fn(), draw });

  createHead(document.createElement('div'));
  await vi.advanceTimersByTimeAsync(100);

  expect(draw).not.toHaveBeenCalled();
});

it('should draw nothing when its host has no size', async () => {
  const draw = vi.fn();
  vi.mocked(createWebglRenderer).mockResolvedValue({ dispose: vi.fn(), draw });
  vi.spyOn(Element.prototype, 'clientHeight', 'get').mockReturnValue(0);

  createHead(document.createElement('div')).update(HEAD_INPUT);
  await vi.advanceTimersByTimeAsync(100);

  expect(draw).not.toHaveBeenCalled();
});

it('should draw one still image when the computer is too slow', async () => {
  const draw = vi.fn();
  vi.mocked(createWebglRenderer).mockResolvedValue({ dispose: vi.fn(), draw });
  vi.mocked(createResolution).mockReturnValue(TOO_SLOW);

  createHead(document.createElement('div')).update(HEAD_INPUT);
  await vi.advanceTimersByTimeAsync(100);

  expect(draw.mock.calls).toMatchObject([[{ face: { isStill: true } }]]);
});

it('should leave no trace in its host when it is destroyed', async () => {
  vi.mocked(createWebglRenderer).mockResolvedValue({ dispose: vi.fn(), draw: vi.fn() });
  const host = document.createElement('div');
  const head = createHead(host);
  head.update(HEAD_INPUT);
  await vi.advanceTimersByTimeAsync(100);

  head.destroy();

  expect(host.outerHTML).toBe('<div></div>');
});
