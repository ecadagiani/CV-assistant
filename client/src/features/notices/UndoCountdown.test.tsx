import { render } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { undoTimeLeft } from 'src/chat/connection/conversation';

import UndoCountdown from './UndoCountdown';

vi.mock('src/chat/connection/conversation');

describe('UndoCountdown', () => {
  it.each([
    { delays: ['1000ms', '2000ms', '3000ms', '4000ms', '5000ms'], timeLeft: 5000 },
    { delays: ['-1500ms', '-500ms', '500ms', '1500ms', '2500ms'], timeLeft: 2500 },
  ])('should put out its cells after $delays when $timeLeft ms are left', ({ delays, timeLeft }) => {
    vi.mocked(undoTimeLeft).mockReturnValue(timeLeft);

    const { container } = render(<UndoCountdown isHeld={false} />);

    expect([...container.querySelectorAll('i')].map(({ style }) => style.animationDelay)).toStrictEqual(delays);
  });
});
