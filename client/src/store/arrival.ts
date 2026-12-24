import { atom } from 'jotai';

import { connectionPhaseState } from './connection';
import { exchangesState, isAsked } from './exchanges';
import { conversationIdState } from './identity';

/**
 * Whether the visitor has asked nothing yet: the page shows its title and the greeting.
 * A visitor who comes back is taken for one who asked something until the server answers: their conversation would push
 * away a title that they had just seen.
 */
export const isArrivalState = atom((get) => {
  const exchanges = get(exchangesState);
  const phase = get(connectionPhaseState);
  const isAnswered = exchanges.length > 0 || (phase !== 'starting' && phase !== 'failed');
  const isComingBack = get(conversationIdState) !== null && !isAnswered;
  return !exchanges.some(isAsked) && !isComingBack;
});
