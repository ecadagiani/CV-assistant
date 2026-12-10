import React from 'react';
import { useTranslation } from 'react-i18next';

import TextChat from 'src/components/TextChat';
import Tooltip from 'src/components/Tooltip';
import { getDateDurationText, getSinceDateText } from 'src/utils/date';
import { escapeForId, sliceWithoutBreakWord } from 'src/utils/string';

import type { TimelineMonthEvent } from './utils';

import {
  Card,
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
} from './cardStyles';

type EventCardProps = {
  onOpenEventModal: () => void;
} & Pick<
  TimelineMonthEvent,
  'end' | 'icon' | 'iconAlt' | 'ongoing' | 'skills' | 'start' | 'summarizedText' | 'text' | 'title' | 'withEventDetail'
>;

function EventCard({
  end,
  icon,
  iconAlt,
  ongoing = false,
  onOpenEventModal,
  skills = [],
  start,
  summarizedText,
  text,
  title,
  withEventDetail = true,
}: EventCardProps) {
  const { i18n, t } = useTranslation();
  const eventDuration = ongoing ? getSinceDateText(t, i18n.language, start) : getDateDurationText(t, start, end);

  return (
    <Card>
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
    </Card>
  );
}

export default EventCard;
