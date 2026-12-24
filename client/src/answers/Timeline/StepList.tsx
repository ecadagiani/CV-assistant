import type { DatedEvent } from './timelineItems';
import type { LitHandlers } from './useLitEvent';

import StepLine from './StepLine';
import * as Styled from './stepStyles';

type StepListProps = {
  /** Most recent first. */
  steps: readonly DatedEvent[];
  toLitHandlers: (eventId: string) => LitHandlers;
};

/** Short steps, one line each. */
function StepList({ steps, toLitHandlers }: StepListProps) {
  return (
    <Styled.StepList>
      {steps.map((step) => (
        <li {...toLitHandlers(step.event.id)} key={step.event.id}>
          <StepLine dated={step} />
        </li>
      ))}
    </Styled.StepList>
  );
}

export default StepList;
