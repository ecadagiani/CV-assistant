import type { ServerResponses, StartResponse, UserMessage } from 'contract/payloads';

import useEventListener from 'src/hooks/useEventListener';

export const EVENT_CHAT_START = 'event:chat:start';
export const EVENT_CHAT_RESET = 'event:chat:reset';
export const EVENT_CHAT_RECEIVE_MESSAGE = 'event:chat:receive_message';
export const EVENT_CHAT_SEND_MESSAGE = 'event:chat:send_message';

/** What each event of the chat carries in its `detail`. */
interface ChatEventDetails {
  [EVENT_CHAT_RECEIVE_MESSAGE]: ServerResponses;
  [EVENT_CHAT_RESET]: undefined;
  [EVENT_CHAT_SEND_MESSAGE]: UserMessage;
  [EVENT_CHAT_START]: StartResponse;
}

function emit<Name extends keyof ChatEventDetails>(name: Name, detail: ChatEventDetails[Name]): boolean {
  return window.dispatchEvent(new CustomEvent(name, { detail }));
}

function useChatEvent<Name extends keyof ChatEventDetails>(
  name: Name,
  callback: (detail: ChatEventDetails[Name]) => void,
): void {
  useEventListener(
    name,
    (e: Event) => {
      // Only emit() above dispatches these events
      callback((e as CustomEvent<ChatEventDetails[Name]>).detail);
    },
    window,
  );
}

export function emitEventChatStart(data: StartResponse): boolean {
  return emit(EVENT_CHAT_START, data);
}

export function emitEventChatReset(): boolean {
  return emit(EVENT_CHAT_RESET, undefined);
}

export function emitEventChatReceiveMessage(data: ServerResponses): boolean {
  return emit(EVENT_CHAT_RECEIVE_MESSAGE, data);
}

export function emitEventChatSendMessage(data: UserMessage): boolean {
  return emit(EVENT_CHAT_SEND_MESSAGE, data);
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

export function useEventChatSendMessage(callback: (data: UserMessage) => void): void {
  useChatEvent(EVENT_CHAT_SEND_MESSAGE, callback);
}
