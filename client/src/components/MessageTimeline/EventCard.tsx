import React from 'react';
import { useTranslation } from 'react-i18next';

import TextChat from 'src/components/TextChat';
import Tooltip from 'src/components/Tooltip';
import { getDateDurationText } from 'src/utils/date';
import { escapeForId, sliceWithoutBreakWord } from 'src/utils/string';

import type { TimelineMonthEvent } from './utils';

import * as Styled from './styles';
import {
  CardContentContainer,
  CardEventDuration,
  CardIcon,
  CardReadMoreButton,
  CardSkillsIcons,
  CardSkillsIconsContainer,
  CardText,
  CardTitle,
  CardTitleContainer,
  CardTopContainer,
} from './styles';

interface EventCardProps extends Pick<
  TimelineMonthEvent,
  'end' | 'icon' | 'iconAlt' | 'skills' | 'start' | 'summarizedText' | 'text' | 'title' | 'withEventDetail'
> {
  onOpenEventModal: () => void;
}

function EventCard({
  end,
  icon,
  iconAlt,
  onOpenEventModal,
  skills = [],
  start,
  summarizedText,
  text,
  title,
  withEventDetail = true,
}: EventCardProps) {
  const { t } = useTranslation();
  const eventDuration = getDateDurationText(t, start, end);

  return (
    <Styled.Card>
      <CardTopContainer>
        {eventDuration && <CardEventDuration>{eventDuration}</CardEventDuration>}
        <CardTitleContainer>
          {icon && <CardIcon alt={iconAlt} src={icon} />}
          <CardTitle>{title}</CardTitle>
        </CardTitleContainer>
      </CardTopContainer>
      <CardContentContainer>
        <CardSkillsIconsContainer>
          {skills.map((skill) => (
            <React.Fragment key={skill.icon}>
              <CardSkillsIcons
                alt={skill.name}
                data-tooltip-id={`timeline_skill_tooltip${escapeForId(title)}${escapeForId(skill.icon)}`}
                src={skill.icon}
              />
              <Tooltip
                content={skill.name}
                id={`timeline_skill_tooltip${escapeForId(title)}${escapeForId(skill.icon)}`}
                place="top"
              />
            </React.Fragment>
          ))}
        </CardSkillsIconsContainer>
        <CardText>
          {/* eslint-disable-next-line @typescript-eslint/prefer-nullish-coalescing -- an empty summary falls back to the text */}
          <TextChat text={withEventDetail ? sliceWithoutBreakWord(summarizedText || text, 0, 100) : text} />
          {withEventDetail && (
            <CardReadMoreButton
              aria-label={t('read_more_about_x_which_open_a_modal', { event: title })}
              onClick={onOpenEventModal}
              type="button"
            >
              {t('read more')}
            </CardReadMoreButton>
          )}
        </CardText>
      </CardContentContainer>
    </Styled.Card>
  );
}

const MemoizedEventCard = React.memo(EventCard);
export default MemoizedEventCard;
