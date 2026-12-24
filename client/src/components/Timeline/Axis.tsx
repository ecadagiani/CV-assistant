import Glyph from 'src/components/Glyph';

import type { AxisSize } from './axisDrawing';
import type { TimelineLayout } from './layoutTimeline';
import type { TimelineItem } from './timelineItems';

import { axisWidth, toLines, toSquares, toYears } from './axisDrawing';
import * as Styled from './styles';

type AxisProps = {
  items: readonly TimelineItem[];
  layout: TimelineLayout;
  /** The item whose squares stand out: the others fade. */
  litId: null | string;
  size: AxisSize;
};

/** The drawing on the left of the cards. The cards say the same in words: a screen reader ignores it. */
function Axis({ items, layout, litId, size }: AxisProps) {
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
      <svg height={layout.height} width={axisWidth(size)}>
        {toLines(items, layout, size).map(({ id, path }) => (
          <Styled.Line d={path} key={id} />
        ))}
        {items.map((item) => (
          <Styled.Squares $isFaded={litId !== null && litId !== item.id} key={item.id}>
            {toSquares(item, items, layout, size).map(({ kind, ...square }) => (
              <Styled.Square {...square} $kind={kind} key={square.y} />
            ))}
          </Styled.Squares>
        ))}
      </svg>
    </Styled.Axis>
  );
}

export default Axis;
