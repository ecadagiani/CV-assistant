import PropTypes from 'prop-types';
import React from 'react';
import { useTranslation } from 'react-i18next';

import TextChat from 'src/components/TextChat';
import Tooltip from 'src/components/Tooltip';
import { getDateDurationText } from 'src/utils/date';
import { escapeForId, sliceWithoutBreakWord } from 'src/utils/string';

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

function EventCard({
  end = undefined,
  icon = undefined,
  iconAlt = undefined,
  onOpenEventModal,
  skills = [],
  start,
  summarizedText = undefined,
  text,
  title,
  withEventDetail = true,
}) {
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
        {skills && (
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
        )}
        <CardText>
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

EventCard.propTypes = {
  end: PropTypes.instanceOf(Date),
  icon: PropTypes.string,
  iconAlt: PropTypes.string,
  onOpenEventModal: PropTypes.func.isRequired,
  skills: PropTypes.arrayOf(
    PropTypes.shape({
      icon: PropTypes.string.isRequired,
      name: PropTypes.string.isRequired,
    }),
  ),
  start: PropTypes.instanceOf(Date).isRequired,
  summarizedText: PropTypes.string,
  text: PropTypes.string.isRequired,
  title: PropTypes.string.isRequired,
  withEventDetail: PropTypes.bool,
};

const MemoizedEventCard = React.memo(EventCard);
export default MemoizedEventCard;
