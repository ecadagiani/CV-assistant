import type { RefObject } from 'react';

import { useEffect, useEffectEvent } from 'react';

type PressOutsideOptions = { isActive: boolean; onPress: () => void };

export function usePressOutside(ref: RefObject<HTMLElement | null>, { isActive, onPress }: PressOutsideOptions): void {
  const reportPressOutside = useEffectEvent(({ target }: PointerEvent) => {
    if (target instanceof Node && !ref.current?.contains(target)) onPress();
  });

  useEffect(
    function listenToPresses() {
      if (!isActive) return undefined;
      const listener = (event: PointerEvent) => {
        reportPressOutside(event);
      };
      document.addEventListener('pointerdown', listener);
      return function stopListening() {
        document.removeEventListener('pointerdown', listener);
      };
    },
    [isActive],
  );
}
