/** What the chat sends to a page, and how a test waits for it. */
import type { ServerMessage, ServerResponses, StreamChunk } from '@cv-assistant/contract/payloads.ts';
import type { Socket } from 'socket.io-client';

/** How long a test waits for the server: an event, a stored document. */
export const EVENT_TIMEOUT_MS = 5000;

export function nextEvent<Payload = ServerResponses>(socket: Socket, event = 'send_responses'): Promise<Payload> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error(`No '${event}' event within ${String(EVENT_TIMEOUT_MS)} ms`));
    }, EVENT_TIMEOUT_MS);
    socket.once(event, (payload: Payload) => {
      clearTimeout(timer);
      resolve(payload);
    });
  });
}

/** The name of the first event of the server on a new connection. */
export function firstEvent(socket: Socket): Promise<string> {
  return new Promise((resolve) => {
    socket.onAny((event: string) => {
      resolve(event);
    });
  });
}

/** A whole reply of the chat. Only one that the LLM writes has a start and a stream (see `ServerResponses`). */
export type Reply = {
  /** The complete answer, sent last. */
  answer: ServerResponses;
  /** The empty response that the stream then fills. */
  start?: ServerResponses | undefined;
  /** The text so far, after each piece of it. */
  stream: StreamChunk[];
};

export function nextReply(socket: Socket): Promise<Reply> {
  return new Promise((resolve, reject) => {
    const stream: StreamChunk[] = [];
    let start: ServerResponses | undefined;
    const timer = setTimeout(() => {
      reject(new Error(`No complete answer within ${String(EVENT_TIMEOUT_MS)} ms`));
    }, EVENT_TIMEOUT_MS);

    function onStream(chunk: StreamChunk): void {
      stream.push(chunk);
    }
    function onResponses(responses: ServerResponses): void {
      if (responses.keepWaiting) {
        start = responses;
        return;
      }
      clearTimeout(timer);
      socket.off('send_stream', onStream);
      socket.off('send_responses', onResponses);
      resolve({ answer: responses, start, stream });
    }
    socket.on('send_stream', onStream);
    socket.on('send_responses', onResponses);
  });
}

/** Everything that the chat answers in a while, to check that it stays silent. */
export function answersDuring(socket: Socket, durationMs: number): Promise<ServerResponses[]> {
  return new Promise((resolve) => {
    const received: ServerResponses[] = [];
    const onResponses = (responses: ServerResponses): void => {
      received.push(responses);
    };
    socket.on('send_responses', onResponses);
    setTimeout(() => {
      socket.off('send_responses', onResponses);
      resolve(received);
    }, durationMs);
  });
}

/** The content of a response: a text, or what its layout shows. */
export function contentOf(response: ServerMessage | undefined): unknown {
  return response && 'content' in response ? response.content : undefined;
}
