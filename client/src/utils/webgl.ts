let isWebGLAvailable: boolean | undefined;

function probeWebGL(): boolean {
  try {
    const context = document.createElement('canvas').getContext('webgl2');
    // browsers keep a few live contexts only: release this one now
    context?.getExtension('WEBGL_lose_context')?.loseContext();
    return Boolean(context);
  } catch {
    return false;
  }
}

/**
 * Whether the browser can create a WebGL 2 context, the one three.js needs, probed once on a canvas of its own:
 * without it, the page draws the 2D lava lamp and never downloads three.js.
 */
export function canUseWebGL(): boolean {
  isWebGLAvailable ??= probeWebGL();
  return isWebGLAvailable;
}
