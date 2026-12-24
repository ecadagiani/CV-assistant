import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import Dialog from 'src/components/Dialog';
import { focusOpener } from 'src/components/Dialog/focusOpener';
import EventDetail from 'src/components/Event/EventDetail';
import { usePeriodText } from 'src/components/Event/usePeriodText';
import { getShortRangeText } from 'src/utils/eventPeriod';

import type { DatedEvent } from './timelineItems';

import * as Styled from './stepStyles';

/** A short step on one line, its date and its title. A press opens its own detail. */
function StepLine({ dated }: { dated: DatedEvent }) {
  const { i18n } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  const toPeriodText = usePeriodText();
  const { event, period } = dated;

  return (
    <>
      <Styled.StepButton
        aria-haspopup="dialog"
        onClick={({ currentTarget }) => {
          focusOpener(currentTarget);
          setIsOpen(true);
        }}
        type="button"
      >
        <Styled.StepDate data-date>{getShortRangeText(i18n.language, period.first, period.last)}</Styled.StepDate>{' '}
        <Styled.StepTitle>{event.title}</Styled.StepTitle>
      </Styled.StepButton>
      {isOpen && (
        <Dialog
          onClose={() => {
            setIsOpen(false);
          }}
          subtitle={toPeriodText(event, period)}
          title={event.title}
        >
          <EventDetail event={event} />
        </Dialog>
      )}
    </>
  );
}

export default StepLine;
