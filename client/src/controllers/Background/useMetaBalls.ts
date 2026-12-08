import { useState } from 'react';

import type { MetaBallConfig } from 'src/components/Scene3D/LavaLamp';

import { useEventChatReceiveMessage, useEventChatReset, useEventChatStart } from 'src/chat/events';
import { getMetaBallColor } from 'src/components/Scene3D/metaBallColor';
import { MAX_META_BALL, RESPONSE_TYPE } from 'src/constants';

/**
 * The balls of the lava lamp: one per message of the bot at the start of the chat, one more per message received,
 * up to MAX_META_BALL, and none after a reset.
 * @returns the balls to draw
 */
function useMetaBalls(): MetaBallConfig[] {
  const [metaBalls, setMetaBalls] = useState<MetaBallConfig[]>([]);

  useEventChatStart((data) => {
    const botMessageLength = data.responses.filter((message) => message.type !== RESPONSE_TYPE.USER_MESSAGE).length;
    setMetaBalls(
      Array.from({ length: Math.min(botMessageLength, MAX_META_BALL) }, (_, i): MetaBallConfig => ({
        color: getMetaBallColor(i),
        spawnMode: 'center',
        strength: 0.4,
        subtract: 15,
      })),
    );
  });

  useEventChatReset(() => {
    setMetaBalls([]);
  });

  useEventChatReceiveMessage((serverResponse) => {
    if (serverResponse.responses.length > 0) {
      setMetaBalls((prevMetaBalls) => {
        const ballsToAdd = Math.min(serverResponse.responses.length, MAX_META_BALL - prevMetaBalls.length);
        return [
          ...prevMetaBalls,
          ...Array.from({ length: ballsToAdd }, (_, i): MetaBallConfig => ({
            color: getMetaBallColor(i + prevMetaBalls.length),
            spawnMode: 'outside',
            strength: 0.4,
            subtract: 15,
          })),
        ];
      });
    }
  });

  return metaBalls;
}

export default useMetaBalls;
