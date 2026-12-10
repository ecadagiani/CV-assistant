import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import type { ServerResponses, StartResponse } from '@cv-assistant/contract/payloads.ts';

import { SERVER_MESSAGES } from '../../../test/helpers/serverPayloads.ts';
import { MAX_META_BALL } from '../../constants/index.ts';
import { emitEventChatReceiveMessage, emitEventChatReset, emitEventChatStart } from '../../services/event.ts';
import { getMetaBallColor } from '../../styles/metaBallColor.ts';
import useMetaBalls from './useMetaBalls.ts';

const BOT_MESSAGE = SERVER_MESSAGES.TEXT_RESPONSE;
const USER_MESSAGE = SERVER_MESSAGES.USER_MESSAGE;

/** The server payloads of the tests, typed as the events carry them. */
function startData(responses: unknown[]): StartResponse {
  return { conversationId: 'conversation-1', responses, userId: 'user-1' } as unknown as StartResponse;
}
function receivedData(responses: unknown[]): ServerResponses {
  return { responses } as unknown as ServerResponses;
}

describe('useMetaBalls', () => {
  it('starts with a ball in the center for each message of the bot in the history', () => {
    const { result } = renderHook(() => useMetaBalls());
    expect(result.current).toStrictEqual([]);

    act(() => {
      emitEventChatStart(startData([USER_MESSAGE, BOT_MESSAGE, BOT_MESSAGE]));
    });

    expect(result.current).toStrictEqual([
      { color: getMetaBallColor(0), color2d: getMetaBallColor(0), spawnMode: 'center' },
      { color: getMetaBallColor(1), color2d: getMetaBallColor(0), spawnMode: 'center' },
    ]);
  });

  it('adds a ball from outside for each message received, up to the maximum', () => {
    const { result } = renderHook(() => useMetaBalls());
    act(() => {
      emitEventChatStart(startData([BOT_MESSAGE]));
    });

    act(() => {
      emitEventChatReceiveMessage(receivedData([BOT_MESSAGE, BOT_MESSAGE]));
    });
    expect(result.current.slice(1)).toStrictEqual([
      { color: getMetaBallColor(1), color2d: getMetaBallColor(0), spawnMode: 'outside' },
      { color: getMetaBallColor(2), color2d: getMetaBallColor(0), spawnMode: 'outside' },
    ]);

    act(() => {
      emitEventChatReceiveMessage(receivedData([]));
    });
    expect(result.current).toHaveLength(3);

    act(() => {
      emitEventChatReceiveMessage(receivedData(Array.from({ length: MAX_META_BALL }, () => BOT_MESSAGE)));
    });
    expect(result.current).toHaveLength(MAX_META_BALL);
  });

  it('removes every ball when the chat is reset', () => {
    const { result } = renderHook(() => useMetaBalls());
    act(() => {
      emitEventChatStart(startData([BOT_MESSAGE, BOT_MESSAGE]));
    });

    act(() => {
      emitEventChatReset();
    });

    expect(result.current).toStrictEqual([]);
  });
});
