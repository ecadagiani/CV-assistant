import { atom } from 'jotai';

import { USER_MESSAGE_TYPE } from 'src/constants';

import { conversationIdState } from './chat';
import { connectionPhaseState } from './connection';
import { exchangesState } from './exchanges';

/**
 * Whether the visitor has asked nothing yet: the page shows its title and the greeting.
 * A visitor who comes back is taken for one who asked something until the server answers: their conversation would push
 * away a title that they had just seen.
 */
export const isArrivalState = atom((get) => {
  const exchanges = get(exchangesState);
  const hasQuestion = exchanges.some(
    ({ question }) => question !== null && question.content.type !== USER_MESSAGE_TYPE.INITIATE,
  );
  const phase = get(connectionPhaseState);
  const isAnswered = exchanges.length > 0 || (phase !== 'starting' && phase !== 'failed');
  const isComingBack = get(conversationIdState) !== null && !isAnswered;
  return !hasQuestion && !isComingBack;
});
