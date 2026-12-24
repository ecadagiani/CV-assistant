import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import type { TimelineContent } from '@cv-assistant/contract/payloads.ts';

import { useMediaQuery } from 'src/hooks/useMediaQuery';
import { MEDIA } from 'src/styles/breakpoints';

import type { TimelineItem } from './timelineItems';

import Axis from './Axis';
import { BRACKET_SIZES } from './brackets';
import { layoutTimeline } from './layoutTimeline';
import Legend from './Legend';
import { HIGHEST_LEVEL, nbEventsIn, toLevel } from './monthLevels';
import PeriodCard from './PeriodCard';
import StepList from './StepList';
import * as Styled from './styles';
import { toDatedEvents, toMonths, toStretches, toTimelineItems } from './timelineItems';
import { useItemSizes } from './useItemSizes';
import { useLitEvent } from './useLitEvent';

/**
 * A career, the most recent first: one square for each month, darker when more happened in it, and beside the squares a
 * card for each period and a line for each short step.
 */
function Timeline({ content: { events, params } }: { content: TimelineContent }) {
  const { t } = useTranslation();
  const isPhone = useMediaQuery(MEDIA.phone);
  const [now] = useState(() => new Date());
  const { litId, toHandlers } = useLitEvent();

  const datedEvents = toDatedEvents(events, now);
  const stretches = toStretches(datedEvents, params?.skipMinLength);
  const months = stretches.flat();
  const levels = new Map(months.map((month) => [month, toLevel(datedEvents, month)]));
  const items = toTimelineItems(datedEvents, stretches);
  const [listRef, sizes] = useItemSizes(items.map(({ id }) => id).join(' '));
  const layout = layoutTimeline({ isGoingOn: [...levels.values()][0] === 'now', items, sizes, stretches });
  const hasMore = [...levels].some(
    ([month, level]) => level === HIGHEST_LEVEL && nbEventsIn(datedEvents, month) > HIGHEST_LEVEL,
  );

  const eventsOf = (item: TimelineItem) => (item.type === 'steps' ? item.steps : [item.dated]);
  const [lit] = items.flatMap((item) =>
    eventsOf(item)
      .filter(({ event }) => event.id === litId)
      .map(({ period }) => ({ itemId: item.id, months: toMonths(period) })),
  );

  return (
    <section aria-label={t('Career, most recent first')}>
      <Legend hasMore={hasMore} levels={new Set(levels.values())} />
      <Styled.Board>
        <Axis
          items={items}
          layout={layout}
          levels={levels}
          lit={lit}
          size={isPhone ? BRACKET_SIZES.phone : BRACKET_SIZES.wide}
        />
        <Styled.Items ref={listRef} style={{ height: layout.height }}>
          {layout.items.map(({ id, top }) => {
            const item = items.find((other) => other.id === id);
            return (
              item && (
                <Styled.Place {...(item.type === 'period' && toHandlers(id))} data-id={id} key={id} style={{ top }}>
                  {item.type === 'period' ? (
                    // a phone has no room for the words of a parallel period
                    <PeriodCard dated={item.dated} isParallel={item.isParallel && !isPhone} />
                  ) : (
                    <StepList steps={item.steps} toHandlers={toHandlers} />
                  )}
                </Styled.Place>
              )
            );
          })}
        </Styled.Items>
      </Styled.Board>
    </section>
  );
}

export default Timeline;
