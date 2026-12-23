/** What the host shows: the head in WebGL2, or the flat one when that is not possible here, or not any more. */
import type { Renderer, Scene } from './renderer.ts';

import { createFlatRenderer } from './flatRenderer.ts';
import { createWebglRenderer } from './webglRenderer.ts';

type Screen = {
  /** Removes the canvas, and releases the graphics context: a browser only keeps a few of them. */
  destroy: () => void;
  /** Draws the scene, unless the canvas already shows it. */
  draw: (scene: Scene) => void;
  /** The head is flat, and cannot move. */
  isFlat: () => boolean;
  /** Nothing can be drawn before that. */
  isReady: () => boolean;
};

function createCanvas(): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  Object.assign(canvas.style, { display: 'block', height: '100%', inset: '0', position: 'absolute', width: '100%' });
  return canvas;
}

/** All that the image of a scene without movement depends on; null when something moves. */
function viewOf({ canvas, face, placement }: Scene): null | string {
  if (face.isMoving || placement.isMoving) return null;
  return JSON.stringify([canvas, face.isStill, face.palette, placement]);
}

/** `onChange` asks for an image: the host has a new canvas, which is empty. */
export function createScreen(host: HTMLElement, onChange: () => void): Screen {
  // a canvas gives one kind of context for good, even once it is lost: the flat head needs another one
  const canvas = createCanvas();
  let renderer: null | Renderer = null;
  let isFlat = false;
  /** The number of the last build started: those before it are of no use any more. */
  let lastBuild = 0;
  let shownView: null | string = null;

  function show(shown: HTMLCanvasElement, next: null | Renderer) {
    renderer?.dispose();
    renderer = next;
    isFlat = shown !== canvas;
    shownView = null;
    host.replaceChildren(shown);
    onChange();
  }

  function showFlat() {
    const flat = createCanvas();
    show(flat, createFlatRenderer(flat));
  }

  async function showLive() {
    const build = ++lastBuild;
    const live = await createWebglRenderer(canvas);
    if (build !== lastBuild || canvas.getContext('webgl2')?.isContextLost()) {
      live?.dispose();
    } else if (live) {
      show(canvas, live);
    } else {
      showFlat();
      releaseContext();
    }
  }

  function onContextLost(event: Event) {
    event.preventDefault(); // or the browser would never give it back
    showFlat();
  }

  function onContextRestored() {
    void showLive();
  }

  /** Gives back the memory of the graphics card, for good. */
  function releaseContext() {
    canvas.removeEventListener('webglcontextlost', onContextLost);
    canvas.removeEventListener('webglcontextrestored', onContextRestored);
    canvas.getContext('webgl2')?.getExtension('WEBGL_lose_context')?.loseContext();
  }

  canvas.addEventListener('webglcontextlost', onContextLost);
  canvas.addEventListener('webglcontextrestored', onContextRestored);
  void showLive();

  return {
    destroy: () => {
      lastBuild++;
      renderer?.dispose();
      releaseContext();
      host.replaceChildren();
    },
    draw: (scene) => {
      const view = viewOf(scene);
      if (view !== null && view === shownView) return;
      renderer?.draw(scene);
      shownView = view;
    },
    isFlat: () => isFlat,
    isReady: () => renderer !== null,
  };
}
