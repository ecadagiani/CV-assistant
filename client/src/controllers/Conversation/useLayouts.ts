import type { ReactElement } from 'react';

import { useEffect, useState } from 'react';

import AnswerError from 'src/components/AnswerError';
import Waiting from 'src/components/Waiting';

import type * as layoutComponents from './layouts';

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
 */
export function useLayouts(): Layouts {
  const [layouts, setLayouts] = useState(() => everywhere(Waiting));

  useEffect(function loadLayouts() {
    importLayouts().then(setLayouts, (error: unknown) => {
      console.error('The code of the layouts could not load', error);
      setLayouts(everywhere(AnswerError));
    });
  }, []);

  return layouts;
}
