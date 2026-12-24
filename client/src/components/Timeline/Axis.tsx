import type { Month } from 'src/utils/eventPeriod';

import Glyph from 'src/components/Glyph';

import type { BracketSize } from './brackets';
import type { TimelineLayout } from './layoutTimeline';
import type { Level } from './monthLevels';
import type { TimelineItem } from './timelineItems';

import { toBrackets } from './brackets';
import { FADING_CELLS, toYears } from './layoutTimeline';
import * as Styled from './styles';

/** What the visitor is on: the bracket of its item and its own months stand out, the others fade. */
export type Lit = { itemId: string; months: readonly Month[] };

type AxisProps = {
  items: readonly TimelineItem[];
  layout: TimelineLayout;
  /** In the order of the page. */
  levels: ReadonlyMap<Month, Level>;
  lit: Lit | undefined;
  size: BracketSize;
};

/** The drawing on the left of the items. They say the same in words: a screen reader ignores it. */
function Axis({ items, layout, levels, lit, size }: AxisProps) {
  const { cellSize, height, monthTops, pitch, skipTops } = layout;
  const { paths, width } = toBrackets(items, layout, size);
  const [[currentMonth, firstLevel] = []] = levels;
  const isFaded = (month: Month) => lit !== undefined && !lit.months.includes(month);

  return (
    <Styled.Axis aria-hidden="true">
      <Styled.Years>
        {toYears(layout).map(({ y, year }) => (
          <Styled.Year key={year} style={{ top: y }}>
            <Styled.Century>{Math.floor(year / 100)}</Styled.Century>
            {String(year % 100).padStart(2, '0')}
          </Styled.Year>
        ))}
        {skipTops.map((top) => (
          <Styled.Skip key={top} style={{ top }}>
            <Glyph name="skip" />
          </Styled.Skip>
        ))}
      </Styled.Years>
      <Styled.Months style={{ width: cellSize }}>
        {currentMonth !== undefined &&
          firstLevel === 'now' &&
          FADING_CELLS.map((side, index) => {
            const margin = (cellSize - side) / 2;
            const top = (monthTops.get(currentMonth) ?? 0) - (index + 1) * pitch + margin;
            return (
              <Styled.FadingMonth
                $isFaded={isFaded(currentMonth)}
                key={side}
                style={{ height: side, left: margin, top, width: side }}
              />
            );
          })}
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
      <svg height={height} width={width}>
        {paths.map(({ id, path }) => (
          <Styled.Bracket $isFaded={lit !== undefined && lit.itemId !== id} d={path} key={id} />
        ))}
      </svg>
    </Styled.Axis>
  );
}

export default Axis;
