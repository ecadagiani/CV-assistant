import type { Month } from 'src/utils/eventPeriod';

import { useMediaQuery } from 'src/hooks/useMediaQuery';
import { MEDIA } from 'src/styles/breakpoints';
import Glyph from 'src/ui/Glyph';

import type { TimelineLayout } from './layoutTimeline';
import type { Level } from './monthLevels';
import type { Lit, TimelineItem } from './timelineItems';

import { BRACKET_SIZES, toBrackets } from './brackets';
import { toYears } from './layoutTimeline';
import MonthSquares from './MonthSquares';
import * as Styled from './styles';

type AxisProps = {
  items: readonly TimelineItem[];
  layout: TimelineLayout;
  /** In the order of the page. */
  levels: ReadonlyMap<Month, Level>;
  /** What stands out: the rest fades. */
  lit: Lit | undefined;
};

/** The years, the squares and the brackets. A screen reader skips them: the items say the same in words. */
function Axis({ items, layout, levels, lit }: AxisProps) {
  const isPhone = useMediaQuery(MEDIA.phone);
  const { paths, width } = toBrackets(items, layout, isPhone ? BRACKET_SIZES.phone : BRACKET_SIZES.wide);

  return (
    <Styled.Axis aria-hidden="true">
      <Styled.Years>
        {toYears(layout).map(({ y, year }) => (
          <Styled.Year key={year} style={{ top: y }}>
            <Styled.Century>{Math.floor(year / 100)}</Styled.Century>
            {String(year % 100).padStart(2, '0')}
          </Styled.Year>
        ))}
        {layout.skipTops.map((top) => (
          <Styled.Skip key={top} style={{ top }}>
            <Glyph name="skip" />
          </Styled.Skip>
        ))}
      </Styled.Years>
      <MonthSquares layout={layout} levels={levels} litMonths={lit?.months} />
      <svg height={layout.height} width={width}>
        {paths.map(({ id, path }) => (
          <Styled.Bracket $isFaded={lit !== undefined && lit.itemId !== id} d={path} key={id} />
        ))}
      </svg>
    </Styled.Axis>
  );
}

export default Axis;
