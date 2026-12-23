import type { ReactElement } from 'react';

import { useAtomValue } from 'jotai';
import { useEffect, useState } from 'react';

import Waiting from 'src/components/Waiting';
import { connectionState } from 'src/store/connection';

import type * as layoutComponents from './layouts';

import MissingLayout from './MissingLayout';

export type Layouts = typeof layoutComponents;

const importLayouts = () => import('./layouts');

/** Puts the same component in the place of every layout. */
const everywhere = (component: () => ReactElement): Layouts => ({
  Event: component,
  Skills: component,
  Timeline: component,
});

/**
 * The components of the answers that have a layout. Their code loads behind the page, which shows its first text without
 * it: cells wait in their place until it is there. Not with `lazy`: React would show the cells for a moment at the first
 * answer of each kind, even with its code there, and what the visitor reads would move.
 * When it could not load, it is asked for again once the conversation opens: the network is back. Once it is there, that
 * gives the same components, without a request.
 */
export function useLayouts(): Layouts {
  const [layouts, setLayouts] = useState(() => everywhere(Waiting));
  const isConnected = useAtomValue(connectionState) === 'open';

  useEffect(
    function loadLayouts() {
      importLayouts().then(setLayouts, (error: unknown) => {
        console.error('The code of the layouts could not load', error);
        setLayouts(everywhere(MissingLayout));
      });
    },
    [isConnected],
  );

  return layouts;
}
