/** What the host shows: the head in WebGL2, or a flat one where that is not possible, or not any more. */
import type { Renderer, Scene } from './renderer';

import { createFlatRenderer } from './flat';
import { createWebglRenderer } from './webgl';

type Screen = {
  /** Removes the canvas and releases the graphics context: a browser only keeps a few of them. */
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

/** Equal for two scenes that give the same image; null when the face moves, because each image is then a new one. */
function stillImageOf({ canvas, face, placement }: Scene): null | string {
  return face.isMoving ? null : JSON.stringify([canvas, face.isStill, face.palette, placement]);
}

/** `onChange` asks for an image: the host has a new canvas, which is empty. */
export function createScreen(host: HTMLElement, onChange: () => void): Screen {
  // a canvas only ever gives one kind of context, even once it is lost: the flat head needs a canvas of its own
  const canvas = createCanvas();
  let renderer: null | Renderer = null;
  let isFlat = false;
  let shownImage: null | string = null;
  /** The number of the last build: an earlier one that ends later is of no use. */
  let lastBuild = 0;

  function show(shown: HTMLCanvasElement, next: null | Renderer) {
    renderer?.dispose();
    renderer = next;
    isFlat = shown !== canvas;
    shownImage = null;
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
      const image = stillImageOf(scene);
      if (image !== null && image === shownImage) return;
      renderer?.draw(scene);
      shownImage = image;
    },
    isFlat: () => isFlat,
    isReady: () => renderer !== null,
  };
}
