import type { ServerResponses, StartResponse } from '@cv-assistant/contract/payloads.ts';
import type { ChatEventDetails } from 'src/services/event';

import useEventListener from 'src/hooks/useEventListener';
import { EVENT_CHAT_RECEIVE_MESSAGE, EVENT_CHAT_RESET, EVENT_CHAT_START } from 'src/services/event';

function useChatEvent<Name extends keyof ChatEventDetails>(
  name: Name,
  callback: (detail: ChatEventDetails[Name]) => void,
): void {
  useEventListener(
    name,
    (e: Event) => {
      // Only emit() of services/event dispatches these events
      callback((e as CustomEvent<ChatEventDetails[Name]>).detail);
    },
    window,
  );
}

export function useEventChatStart(callback: (data: StartResponse) => void): void {
  useChatEvent(EVENT_CHAT_START, callback);
}

export function useEventChatReset(callback: () => void): void {
  useChatEvent(EVENT_CHAT_RESET, callback);
}

export function useEventChatReceiveMessage(callback: (data: ServerResponses) => void): void {
  useChatEvent(EVENT_CHAT_RECEIVE_MESSAGE, callback);
}
