import type { Month } from 'src/utils/eventPeriod';

import type { TimelineLayout } from './layoutTimeline';
import type { Level } from './monthLevels';

import { toThinningSquares } from './layoutTimeline';
import { isCareerOngoing } from './monthLevels';
import * as Styled from './styles';

type MonthSquaresProps = {
  layout: TimelineLayout;
  /** Most recent first. */
  levels: ReadonlyMap<Month, Level>;
  /** The months that stand out: the others fade. */
  litMonths: readonly Month[] | undefined;
};

/** One square per month, and smaller ones that thin out above the current month of an ongoing career. */
function MonthSquares({ layout, levels, litMonths }: MonthSquaresProps) {
  const { cellSize, monthTops } = layout;
  const [currentMonth = 0] = levels.keys();
  const isFaded = (month: Month) => litMonths !== undefined && !litMonths.includes(month);

  return (
    <Styled.Months style={{ width: cellSize }}>
      {isCareerOngoing(levels) &&
        toThinningSquares(layout).map(({ left, side, top }) => (
          <Styled.ThinningSquare
            $isFaded={isFaded(currentMonth)}
            key={side}
            style={{ height: side, left, top, width: side }}
          />
        ))}
      {[...levels].map(([month, level]) => (
        <Styled.Month
          $isFaded={isFaded(month)}
          $level={level}
          data-level={level}
          key={month}
          style={{ height: cellSize, top: monthTops.get(month), width: cellSize }}
        />
      ))}
    </Styled.Months>
  );
}

export default MonthSquares;
