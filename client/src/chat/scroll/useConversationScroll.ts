import { useAtomValue } from 'jotai';
import { useLayoutEffect, useState, useSyncExternalStore } from 'react';

import { isWaitingVisibleState } from 'src/store/answer';
import { isArrivalState } from 'src/store/arrival';
import { shownMessagesState } from 'src/store/messages';

import type { ScrollPlace } from './scrollPlace';

import { ConversationScroll } from './conversationScroll';

/** The scroll of the conversation, which follows its messages, and where the visitor is in it. */
export function useConversationScroll(): { scroll: ConversationScroll } & ScrollPlace {
  const [scroll] = useState(() => new ConversationScroll());
  const isArrival = useAtomValue(isArrivalState);
  const isWaiting = useAtomValue(isWaitingVisibleState);
  const messages = useAtomValue(shownMessagesState);
  const place = useSyncExternalStore(scroll.subscribe, scroll.getPlace);

  useLayoutEffect(
    function followConversation() {
      scroll.follow({ isArrival, isWaiting, messages });
    },
    [isArrival, isWaiting, messages, scroll],
  );

  return { ...place, scroll };
}
