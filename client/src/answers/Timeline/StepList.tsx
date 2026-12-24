import type { DatedEvent } from './timelineItems';
import type { useLitEvent } from './useLitEvent';

import StepLine from './StepLine';
import * as Styled from './stepStyles';

type StepListProps = {
  /** From the most recent one. */
  steps: readonly DatedEvent[];
  toHandlers: ReturnType<typeof useLitEvent>['toHandlers'];
};

/** Some short steps, one line each. */
function StepList({ steps, toHandlers }: StepListProps) {
  return (
    <Styled.StepList>
      {steps.map((step) => (
        <li {...toHandlers(step.event.id)} key={step.event.id}>
          <StepLine dated={step} />
        </li>
      ))}
    </Styled.StepList>
  );
}

export default StepList;
