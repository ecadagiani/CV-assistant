import { useState } from 'react';

import { UNDO_DURATION } from 'src/constants';

import * as Styled from './styles';

type UndoCountdownProps = {
  /** In ms. Read once: from there, the cells keep the time themselves. */
  getTimeLeft: () => number;
  isHeld: boolean;
};

const SECONDS = Array.from({ length: UNDO_DURATION / 1000 }, (_, second) => second + 1);

/** The seconds that are left to undo: one cell each, which goes out with it, the last one first. */
function UndoCountdown({ getTimeLeft, isHeld }: UndoCountdownProps) {
  // another notice can have taken the place of this one meanwhile: the cells of that time are out from the start
  const [timeSpent] = useState(() => UNDO_DURATION - getTimeLeft());

  return (
    <Styled.Countdown $isHeld={isHeld} aria-hidden="true">
      {SECONDS.map((second) => (
        <i key={second} style={{ animationDelay: `${String(Math.round(second * 1000 - timeSpent))}ms` }} />
      ))}
    </Styled.Countdown>
  );
}

export default UndoCountdown;
