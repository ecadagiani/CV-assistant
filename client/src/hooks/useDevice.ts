import { useSyncExternalStore } from 'react';

import { DEVICE_SIZE } from 'src/styles';

/**
 * Calls back on each resize of the window.
 * @param onResize - called on each resize
 * @returns a function that stops listening
 */
function subscribeToResize(onResize: () => void): () => void {
  window.addEventListener('resize', onResize);
  return () => {
    window.removeEventListener('resize', onResize);
  };
}

/**
 * Tells whether the window is at most this wide, kept up to date on resize.
 * @param deviceMaxSize - the largest width, in pixels
 * @returns true while the window is not wider
 */
export function useDeviceSize(deviceMaxSize: number): boolean {
  return useSyncExternalStore(subscribeToResize, () => window.innerWidth <= deviceMaxSize);
}

export function useMobileSize() {
  return useDeviceSize(DEVICE_SIZE.tablet);
}
