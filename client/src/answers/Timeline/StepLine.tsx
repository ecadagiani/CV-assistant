import { useTranslation } from 'react-i18next';

import EventDialog from 'src/answers/Event/EventDialog';
import { usePeriodText } from 'src/answers/Event/usePeriodText';
import { useDialogState } from 'src/ui/Dialog/useDialogState';
import { getShortRangeText } from 'src/utils/eventPeriod';

import type { DatedEvent } from './timelineItems';

import * as Styled from './stepStyles';

function StepLine({ dated: { event, period } }: { dated: DatedEvent }) {
  const { i18n } = useTranslation();
  const dialog = useDialogState();
  const periodText = usePeriodText(event, period);

  return (
    <>
      <Styled.StepButton
        aria-haspopup="dialog"
        onClick={({ currentTarget }) => {
          dialog.open(currentTarget);
        }}
        type="button"
      >
        {/* data-date: the line of the timeline arrives at the first one of the list, measured by useItemSizes.ts */}
        <Styled.StepDate data-date>{getShortRangeText(i18n.language, period.first, period.last)}</Styled.StepDate>{' '}
        <Styled.StepTitle>{event.title}</Styled.StepTitle>
      </Styled.StepButton>
      {dialog.isOpen && <EventDialog event={event} onClose={dialog.close} periodText={periodText} />}
    </>
  );
}

export default StepLine;
