import { useState } from 'react';

import { undoTimeLeft } from 'src/chat/connection/conversation';
import { UNDO_DURATION } from 'src/constants';

import * as Styled from './styles';

const SECONDS = Array.from({ length: UNDO_DURATION / 1000 }, (_, second) => second + 1);

/** One cell per second left to undo, which goes out when that second is over. */
function UndoCountdown({ isHeld }: { isHeld: boolean }) {
  // read once, then the animations keep the time. More than 0 when another notice had taken the place of this one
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
