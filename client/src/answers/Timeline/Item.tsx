import type { TimelineItem } from './timelineItems';
import type { LitHandlers } from './useLitEvent';

import LongEventCard from './LongEventCard';
import StepList from './StepList';
import * as Styled from './styles';

type ItemProps = {
  item: TimelineItem;
  toLitHandlers: (eventId: string) => LitHandlers;
  top: number;
};

/** What stands beside the squares: the card of a long event, or a list of short steps. */
function Item({ item, toLitHandlers, top }: ItemProps) {
  if (item.type === 'steps') {
    return (
      <Styled.Item data-id={item.id} style={{ top }}>
        <StepList steps={item.steps} toLitHandlers={toLitHandlers} />
      </Styled.Item>
    );
  }

  return (
    <Styled.Item {...toLitHandlers(item.id)} data-id={item.id} style={{ top }}>
      <LongEventCard dated={item.dated} isParallel={item.isParallel} />
    </Styled.Item>
  );
}

export default Item;
