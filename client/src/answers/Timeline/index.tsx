import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import type { TimelineContent } from '@cv-assistant/contract/payloads.ts';

import Axis from './Axis';
import Item from './Item';
import { layoutTimeline } from './layoutTimeline';
import Legend from './Legend';
import { hasBusierMonth, isCareerOngoing, toMonthLevels } from './monthLevels';
import * as Styled from './styles';
import { findLit, toDatedEvents, toStretches, toTimelineItems } from './timelineItems';
import { useItemSizes } from './useItemSizes';
import { useLitEvent } from './useLitEvent';

/** A career, most recent first: one square per month, darker when it was busier, and each event beside its months. */
function Timeline({ content: { events, params } }: { content: TimelineContent }) {
  const { t } = useTranslation();
  const [now] = useState(() => new Date());
  const { litId, toLitHandlers } = useLitEvent();

  const datedEvents = toDatedEvents(events, now);
  const stretches = toStretches(datedEvents, params?.skipMinLength);
  const levels = toMonthLevels(datedEvents, stretches.flat());
  const items = toTimelineItems(datedEvents, stretches);
  const [listRef, sizes] = useItemSizes(items);
  const layout = layoutTimeline({ isOngoing: isCareerOngoing(levels), items, sizes, stretches });

  return (
    <section aria-label={t('Career, most recent first')}>
      <Legend hasMore={hasBusierMonth(datedEvents, levels)} levels={new Set(levels.values())} />
      <Styled.Board>
        <Axis items={items} layout={layout} levels={levels} lit={findLit(items, litId)} />
        <Styled.Items ref={listRef} style={{ height: layout.height }}>
          {layout.items.map(({ id, top }) => {
            const item = items.find((other) => other.id === id);
            return item && <Item item={item} key={id} toLitHandlers={toLitHandlers} top={top} />;
          })}
        </Styled.Items>
      </Styled.Board>
    </section>
  );
}

export default Timeline;
