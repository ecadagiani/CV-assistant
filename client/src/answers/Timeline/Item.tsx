import type { TimelineItem } from './timelineItems';
import type { HighlightHandlers } from './useHighlightedEvent';

import LongEventCard from './LongEventCard';
import StepList from './StepList';
import * as Styled from './styles';

type ItemProps = {
  getHighlightHandlers: (eventId: string) => HighlightHandlers;
  item: TimelineItem;
  top: number;
};

function Item({ getHighlightHandlers, item, top }: ItemProps) {
  if (item.type === 'steps') {
    return (
      <Styled.Item data-id={item.id} style={{ top }}>
        <StepList getHighlightHandlers={getHighlightHandlers} steps={item.steps} />
      </Styled.Item>
    );
  }

  return (
    <Styled.Item {...getHighlightHandlers(item.id)} data-id={item.id} style={{ top }}>
      <LongEventCard dated={item.dated} isParallel={item.isParallel} />
    </Styled.Item>
  );
}

export default Item;
