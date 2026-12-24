import { atom } from 'jotai';

import { connectionPhaseState } from './connection';
import { exchangesState, isAsked } from './exchanges';
import { conversationIdState } from './identity';

/**
 * Whether the page shows its title and the greeting: the visitor has asked nothing yet. For one who comes back, the
 * title waits for the server, because an old conversation would push it away at once.
 */
export const isArrivalState = atom((get) => {
  const exchanges = get(exchangesState);
  const phase = get(connectionPhaseState);
  const isHistoryKnown = exchanges.length > 0 || (phase !== 'starting' && phase !== 'failed');
  const mayHaveHistory = get(conversationIdState) !== null && !isHistoryKnown;
  return !exchanges.some(isAsked) && !mayHaveHistory;
});
