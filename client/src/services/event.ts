import type { ServerResponses, StartResponse, UserMessage } from '@cv-assistant/contract/payloads.ts';

export const EVENT_CHAT_START = 'event:chat:start';
export const EVENT_CHAT_RESET = 'event:chat:reset';
export const EVENT_CHAT_RECEIVE_MESSAGE = 'event:chat:receive_message';
export const EVENT_CHAT_SEND_MESSAGE = 'event:chat:send_message';

/** What each event of the chat carries in its `detail`. */
export type ChatEventDetails = {
  [EVENT_CHAT_RECEIVE_MESSAGE]: ServerResponses;
  [EVENT_CHAT_RESET]: undefined;
  [EVENT_CHAT_SEND_MESSAGE]: UserMessage;
  [EVENT_CHAT_START]: StartResponse;
};

function emit<Name extends keyof ChatEventDetails>(name: Name, detail: ChatEventDetails[Name]): boolean {
  return window.dispatchEvent(new CustomEvent(name, { detail }));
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
