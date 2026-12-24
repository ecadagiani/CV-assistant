import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import type { TimelineContent } from '@cv-assistant/contract/payloads.ts';

import { useMediaQuery } from 'src/hooks/useMediaQuery';
import { MEDIA } from 'src/styles/breakpoints';

import type { TimelineItem } from './timelineItems';

import Axis from './Axis';
import { AXIS_SIZES } from './axisDrawing';
import DatedCard from './DatedCard';
import GroupCard from './GroupCard';
import { layoutTimeline, toStretches } from './layoutTimeline';
import Legend from './Legend';
import * as Styled from './styles';
import { toTimelineItems } from './timelineItems';
import { useCardSizes } from './useCardSizes';
import { useLitItem } from './useLitItem';

/** A career, the most recent first: one square for each month, and a card beside the squares of each event. */
function Timeline({ content: { events, params } }: { content: TimelineContent }) {
  const { t } = useTranslation();
  const isPhone = useMediaQuery(MEDIA.phone);
  const [now] = useState(() => new Date());
  const { litId, toHandlers } = useLitItem();

  const items = toTimelineItems(events, now);
  const [listRef, sizes] = useCardSizes(items.map(({ id }) => id).join(' '));
  const layout = layoutTimeline(items, toStretches(items, params?.skipMinLength), sizes);

  const renderCard = (item: TimelineItem) => {
    if (item.type === 'group') return <GroupCard steps={item.steps} />;
    const isParallel = item.type === 'period' && item.isParallel && !isPhone; // a phone has no room for these words
    return <DatedCard event={item.event} isParallel={isParallel} isStep={item.type === 'step'} period={item.period} />;
  };

  return (
    <section aria-label={t('Career, most recent first')}>
      <Legend />
      <Styled.Board>
        <Axis items={items} layout={layout} litId={litId} size={isPhone ? AXIS_SIZES.phone : AXIS_SIZES.wide} />
        <Styled.Cards ref={listRef} style={{ height: layout.height }}>
          {layout.cards.map(({ id, top }) => {
            const item = items.find((other) => other.id === id);
            return (
              item && (
                <Styled.Place {...toHandlers(id)} data-id={id} key={id} style={{ top }}>
                  {renderCard(item)}
                </Styled.Place>
              )
            );
          })}
        </Styled.Cards>
      </Styled.Board>
    </section>
  );
}

export default Timeline;
