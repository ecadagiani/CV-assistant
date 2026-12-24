import { useTranslation } from 'react-i18next';

import { Heading } from 'src/components/Event/detailStyles';
import EventCard from 'src/components/Event/EventCard';
import EventDetail from 'src/components/Event/EventDetail';
import { Period } from 'src/components/Event/styles';
import { getEventPeriodText, getMonthRangeText } from 'src/utils/eventPeriod';

import type { DatedEvent } from './timelineItems';

import * as Styled from './styles';

/** Several short steps in one card. Its dialog gives each of them whole. */
function GroupCard({ steps }: { steps: readonly DatedEvent[] }) {
  const { i18n, t } = useTranslation();
  const first = Math.min(...steps.map(({ period }) => period.first));
  const last = Math.max(...steps.map(({ period }) => period.last));

  return (
    <EventCard
      detail={steps.map(({ event, period }) => (
        <Styled.Step key={event.id}>
          <div>
            <Period>{getEventPeriodText(t, i18n.language, period)}</Period>
            <Heading>{event.title}</Heading>
          </div>
          <EventDetail event={event} headingAs="h4" />
        </Styled.Step>
      ))}
      hasMore
      period={getMonthRangeText(i18n.language, first, last)}
      text={steps.map(({ event }) => event.title).join('\u00A0· ')}
      title={t('x_short_steps', { nbSteps: steps.length })}
    />
  );
}

export default GroupCard;
