import type { Line } from './coordinates';

import * as Styled from './cardStyles';

/** The line between two linked skills. */
function LinkLine({ line: { across, column, down, goesLeft, row } }: { line: Line }) {
  const isSlanted = across > 0;

  return (
    <Styled.Line
      $isSlanted={isSlanted}
      aria-hidden="true"
      style={{ '--across': across, '--column': column, '--down': down, '--row': row }}
    >
      <line x1={goesLeft ? '100%' : 0} x2={isSlanted && !goesLeft ? '100%' : 0} y1="0" y2="100%" />
    </Styled.Line>
  );
}

export default LinkLine;
