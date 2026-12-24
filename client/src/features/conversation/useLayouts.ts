import { useAtomValue } from 'jotai';
import { useEffect, useState } from 'react';

import { connectionState } from 'src/store/connection';
import Waiting from 'src/ui/Waiting';

import type * as layoutComponents from './layouts';

import MissingLayout from './MissingLayout';

export type Layouts = typeof layoutComponents;

const LOADING_LAYOUTS: Layouts = { Event: Waiting, Skills: Waiting, Timeline: Waiting };
const MISSING_LAYOUTS: Layouts = { Event: MissingLayout, Skills: MissingLayout, Timeline: MissingLayout };

// React Compiler cannot compile a hook that holds an import()
const importLayouts = () => import('./layouts');

/**
 * The components of the answers that have a layout. Their code loads after the first text of the page, and is asked for
 * again when the connection comes back.
 * Not `lazy`: React would show its fallback for a moment at the first answer of each kind, even with the code there, and
 * what the visitor reads would move.
 */
export function useLayouts(): Layouts {
  const [layouts, setLayouts] = useState(LOADING_LAYOUTS);
  const isConnected = useAtomValue(connectionState) === 'open';

  useEffect(
    function loadLayouts() {
      importLayouts().then(setLayouts, (error: unknown) => {
        console.error('The code of the layouts could not load', error);
        setLayouts(MISSING_LAYOUTS);
      });
    },
    [isConnected],
  );

  return layouts;
}
