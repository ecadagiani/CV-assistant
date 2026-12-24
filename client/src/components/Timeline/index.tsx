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
import { nbEventsIn, toLevel } from './monthLevels';
import PeriodCard from './PeriodCard';
import StepLine from './StepLine';
import { StepList } from './stepStyles';
import * as Styled from './styles';
import { toDatedEvents, toMonths, toStretches, toTimelineItems } from './timelineItems';
import { useItemSizes } from './useItemSizes';
import { useLitItem } from './useLitItem';

/**
 * A career, the most recent first: one square for each month, darker when more happened in it, and beside the squares a
 * card for each period and a line for each short step.
 */
function Timeline({ content: { events, params } }: { content: TimelineContent }) {
  const { t } = useTranslation();
  const isPhone = useMediaQuery(MEDIA.phone);
  const [now] = useState(() => new Date());
  const { litId, toHandlers } = useLitItem();

  const datedEvents = toDatedEvents(events, now);
  const stretches = toStretches(datedEvents, params?.skipMinLength);
  const months = stretches.flat();
  const levels = new Map(months.map((month) => [month, toLevel(datedEvents, month)]));
  const items = toTimelineItems(datedEvents, stretches);
  const [listRef, sizes] = useItemSizes(items.map(({ id }) => id).join(' '));
  const isGoingOn = datedEvents.some(({ period }) => period.isOngoing);
  const layout = layoutTimeline({ isGoingOn, items, sizes, stretches });

  const eventsOf = (item: TimelineItem) => (item.type === 'steps' ? item.steps : [item.dated]);
  const [lit] = items.flatMap((item) =>
    eventsOf(item)
      .filter(({ event }) => event.id === litId)
      .map(({ period }) => ({ itemId: item.id, months: toMonths(period) })),
  );

  return (
    <section aria-label={t('Career, most recent first')}>
      <Legend hasMore={months.some((month) => nbEventsIn(datedEvents, month) > 3)} levels={new Set(levels.values())} />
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
            if (item?.type === 'period')
              return (
                <Styled.Place {...toHandlers(id)} data-id={id} key={id} style={{ top }}>
                  {/* a phone has no room for the words of a parallel period */}
                  <PeriodCard dated={item.dated} isParallel={item.isParallel && !isPhone} />
                </Styled.Place>
              );
            return (
              <Styled.Place data-id={id} key={id} style={{ top }}>
                <StepList>
                  {item?.steps.map((step) => (
                    <li {...toHandlers(step.event.id)} key={step.event.id}>
                      <StepLine dated={step} />
                    </li>
                  ))}
                </StepList>
              </Styled.Place>
            );
          })}
        </Styled.Items>
      </Styled.Board>
    </section>
  );
}

export default Timeline;
