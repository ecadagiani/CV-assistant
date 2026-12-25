import type { DatedEvent } from './timelineItems';
import type { HighlightHandlers } from './useHighlightedEvent';

import StepLine from './StepLine';
import * as Styled from './stepStyles';

type StepListProps = {
  getHighlightHandlers: (eventId: string) => HighlightHandlers;
  /** Most recent first. */
  steps: readonly DatedEvent[];
};

function StepList({ getHighlightHandlers, steps }: StepListProps) {
  return (
    <Styled.StepList>
      {steps.map((step) => (
        <li {...getHighlightHandlers(step.event.id)} key={step.event.id}>
          <StepLine dated={step} />
        </li>
      ))}
    </Styled.StepList>
  );
}

export default StepList;
