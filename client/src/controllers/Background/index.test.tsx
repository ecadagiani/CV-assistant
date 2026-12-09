import { render } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { getSkyBackgroundColor } from '../../styles/skyColor.ts';

/** Counts the loads of the 3D module, which each test replaces. */
const loadScene3D = vi.fn<() => void>();

type FakeScene3DProps = { backgroundColor: string; metaBalls: unknown[] };

/**
 * Background, fresh for each test: React.lazy keeps the module it loaded once.
 * @param options.webGL - what the WebGL probe answers
 * @param options.scene3D - the 3D module: a component, or the error its import fails with
 */
async function renderBackground({
  scene3D,
  webGL,
}: {
  scene3D: ((props: FakeScene3DProps) => null) | Error;
  webGL: boolean;
}) {
  vi.resetModules();
  vi.doMock('../../utils/webgl.ts', () => ({ canUseWebGL: () => webGL }));
  vi.doMock('../../components/Scene3D/index.tsx', () => {
    loadScene3D();
    if (scene3D instanceof Error) throw scene3D;
    return { default: scene3D };
  });
  const { default: Background } = await import('./index.tsx');
  return render(<Background />);
}

/** A color as the browser computes it. */
function toRgb(color: string) {
  const element = document.createElement('div');
  element.style.backgroundColor = color;
  return element.style.backgroundColor;
}

/** The 2D lamp draws its blobs through an SVG filter of its own. */
const has2DLamp = (container: HTMLElement) => container.querySelector('filter#goo') !== null;

beforeEach(() => {
  loadScene3D.mockClear();
});

describe('Background', () => {
  it('draws the 2D lamp without loading the 3D module when the browser has no WebGL', async () => {
    const { container } = await renderBackground({ scene3D: () => null, webGL: false });

    expect(has2DLamp(container)).toBe(true);
    expect(loadScene3D).not.toHaveBeenCalled();
  });

  it('loads the 3D scene and gives it the sky color, which fills the page meanwhile', async () => {
    const scene3D = vi.fn<(props: FakeScene3DProps) => null>(() => null);
    const { container } = await renderBackground({ scene3D, webGL: true });

    const sceneContainer = container.firstElementChild;
    if (!sceneContainer) throw new TypeError('Background rendered nothing');
    expect(getComputedStyle(sceneContainer).backgroundColor).toBe(toRgb(getSkyBackgroundColor()));
    await vi.waitFor(() => {
      expect(scene3D).toHaveBeenCalled();
    });
    expect(scene3D.mock.lastCall?.[0]).toStrictEqual({ backgroundColor: getSkyBackgroundColor(), metaBalls: [] });
    expect(has2DLamp(container)).toBe(false);
  });

  it('draws the 2D lamp when the 3D module fails to load', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined); // React logs the error it hands to the boundary
    const { container } = await renderBackground({ scene3D: new Error('network error'), webGL: true });

    await vi.waitFor(() => {
      expect(has2DLamp(container)).toBe(true);
    });
    expect(loadScene3D).toHaveBeenCalledOnce();
  });

  it('draws the 2D lamp when the 3D scene throws', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const { container } = await renderBackground({
      scene3D: () => {
        throw new Error('WebGL context lost');
      },
      webGL: true,
    });

    await vi.waitFor(() => {
      expect(has2DLamp(container)).toBe(true);
    });
  });
});
