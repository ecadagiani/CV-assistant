import type { LavaLampProps } from 'react-lava-lamp';

import { act, render } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import type { StartResponse } from '@cv-assistant/contract/payloads.ts';

import { SERVER_MESSAGES } from '../../../test/helpers/serverPayloads.ts';
import { emitEventChatStart } from '../../services/event.ts';
import { getMetaBallColor } from '../../styles/metaBallColor.ts';
import { getSkyBackgroundColor } from '../../styles/skyColor.ts';
import Background from './index.tsx';

// the lamp is tested in its own package: here, what the background gives it
const lavaLamp = vi.hoisted(() => vi.fn<(props: LavaLampProps) => null>(() => null));
vi.mock('react-lava-lamp', () => ({ LavaLamp: lavaLamp }));

/** A color as the browser computes it. */
function toRgb(color: string) {
  const element = document.createElement('div');
  element.style.backgroundColor = color;
  return element.style.backgroundColor;
}

describe('Background', () => {
  it('paints the sky color behind the lamp, and lights, fogs and floors the lamp with it', () => {
    const { container } = render(<Background />);

    const sceneContainer = container.firstElementChild;
    if (!sceneContainer) throw new TypeError('Background rendered nothing');
    expect(getComputedStyle(sceneContainer).backgroundColor).toBe(toRgb(getSkyBackgroundColor()));
    expect(lavaLamp.mock.lastCall?.[0]).toStrictEqual({
      balls: [],
      environment: `${import.meta.env.VITE_API_URL}/images/environment3d.hdr`,
      fogColor: getSkyBackgroundColor(),
      ground: getSkyBackgroundColor(),
      lightColor: getSkyBackgroundColor(),
    });
  });

  it('gives the lamp a ball for each message of the bot', () => {
    render(<Background />);

    act(() => {
      emitEventChatStart({
        conversationId: 'conversation-1',
        responses: [SERVER_MESSAGES.TEXT_RESPONSE, SERVER_MESSAGES.TEXT_RESPONSE],
        userId: 'user-1',
      } as unknown as StartResponse);
    });

    expect(lavaLamp.mock.lastCall?.[0].balls).toStrictEqual([
      { color: getMetaBallColor(0), color2d: getMetaBallColor(0), spawnMode: 'center' },
      { color: getMetaBallColor(1), color2d: getMetaBallColor(0), spawnMode: 'center' },
    ]);
  });
});
