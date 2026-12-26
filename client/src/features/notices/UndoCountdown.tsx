import { useState } from 'react';

import { undoTimeLeft } from 'src/chat/connection/conversation';
import { UNDO_DURATION } from 'src/constants';

import * as Styled from './styles';

const SECONDS = Array.from({ length: UNDO_DURATION / 1000 }, (_, second) => second + 1);

/** One cell for each second left to undo. It goes out when its second is over. */
function UndoCountdown({ isHeld }: { isHeld: boolean }) {
  // read once: the animations then keep the time. Above 0 when another notice had taken the place of this one
  const [timeSpent] = useState(() => UNDO_DURATION - undoTimeLeft());

  return (
    <Styled.Countdown $isHeld={isHeld} aria-hidden="true">
      {SECONDS.map((second) => (
        <i key={second} style={{ animationDelay: `${String(Math.round(second * 1000 - timeSpent))}ms` }} />
      ))}
    </Styled.Countdown>
  );
}

export default UndoCountdown;
