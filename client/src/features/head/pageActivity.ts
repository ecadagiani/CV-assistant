import type { PageActivity } from 'src/headEngine/types';

type Situation = {
  isOffline: boolean;
  /** A layout, a text far above the last answer, or a dialog. */
  isReading: boolean;
  /** The conversation is shown to someone who cannot write in it. */
  isReadOnly: boolean;
  isTyping: boolean;
  /** The page waits for the answer, or for the rest of it. */
  isWaiting: boolean;
};

/** Several of these things can be true at once: the first one, in this order, wins. */
export function pageActivity({ isOffline, isReading, isReadOnly, isTyping, isWaiting }: Situation): PageActivity {
  if (isOffline) return 'off';
  if (isWaiting && !isReadOnly) return 'thinking';
  if (isTyping && !isReadOnly) return 'listening';
  return isReading ? 'reading' : 'idle';
}
