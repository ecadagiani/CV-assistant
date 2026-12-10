import type { LavaLampBall } from 'react-lava-lamp';

import { useState } from 'react';

import { useEventChatReceiveMessage, useEventChatReset, useEventChatStart } from 'src/chat/events';
import { MAX_META_BALL, RESPONSE_TYPE } from 'src/constants';
import { getMetaBallColor } from 'src/styles/metaBallColor';

// the goo filter of the 2D lamp melts blobs of different colors with seams: one color for every blob
const COLOR_2D = getMetaBallColor(0);

/**
 * The balls of the lava lamp: one per message of the bot at the start of the chat, one more per message received,
 * up to MAX_META_BALL, and none after a reset. Their colors vary in 3D, and are one in 2D.
 * @returns the balls to draw
 */
function useMetaBalls(): LavaLampBall[] {
  const [metaBalls, setMetaBalls] = useState<LavaLampBall[]>([]);

  useEventChatStart((data) => {
    const botMessageLength = data.responses.filter((message) => message.type !== RESPONSE_TYPE.USER_MESSAGE).length;
    setMetaBalls(
      Array.from({ length: Math.min(botMessageLength, MAX_META_BALL) }, (_, i): LavaLampBall => ({
        color: getMetaBallColor(i),
        color2d: COLOR_2D,
        spawnMode: 'center',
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
          ...Array.from({ length: ballsToAdd }, (_, i): LavaLampBall => ({
            color: getMetaBallColor(i + prevMetaBalls.length),
            color2d: COLOR_2D,
            spawnMode: 'outside',
          })),
        ];
      });
    }
  });

  return metaBalls;
}

export default useMetaBalls;
