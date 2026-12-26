import { useAtomValue } from 'jotai';
import { useEffect, useState } from 'react';

import { connectionState } from 'src/store/connection';
import Waiting from 'src/ui/Waiting';

import type * as tallAnswerComponents from './tallAnswers';

import AnswerLoadError from './AnswerLoadError';

export type TallAnswers = typeof tallAnswerComponents;

const LOADING_TALL_ANSWERS: TallAnswers = { Event: Waiting, Skills: Waiting, Timeline: Waiting };
const MISSING_TALL_ANSWERS: TallAnswers = {
  Event: AnswerLoadError,
  Skills: AnswerLoadError,
  Timeline: AnswerLoadError,
};

// React Compiler cannot compile a hook that holds an import()
const importTallAnswers = () => import('./tallAnswers');

/**
 * The components of the tall answers. Their code loads after the first render, and again when the connection comes
 * back, in case it was missing.
 * Not `lazy`: at the first answer of each kind, React would show its fallback for a moment, even with the code already
 * loaded, and the text being read would move.
 */
export function useTallAnswers(): TallAnswers {
  const [tallAnswers, setTallAnswers] = useState(LOADING_TALL_ANSWERS);
  const isConnected = useAtomValue(connectionState) === 'open';

  useEffect(
    function loadTallAnswers() {
      importTallAnswers().then(setTallAnswers, (error: unknown) => {
        console.error('The code of the tall answers could not load', error);
        setTallAnswers(MISSING_TALL_ANSWERS);
      });
    },
    [isConnected],
  );

  return tallAnswers;
}
