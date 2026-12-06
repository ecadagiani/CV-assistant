import PropTypes from 'prop-types';
import { Fragment } from 'react';
import { useTranslation } from 'react-i18next';

import TextChat from 'src/components/TextChat';
import Tooltip from 'src/components/Tooltip';
import { FONT_SIZE } from 'src/styles';
import { getDateDurationText } from 'src/utils/date';
import { escapeForId } from 'src/utils/string';

import * as Styled from './styles';

function EventDescription({
  DescriptionComponent = 'div',
  end = undefined,
  skills = [],
  start,
  text,
  title,
  TitleComponent = 'h2',
  withSkillsDetails = false,
}) {
  const { t } = useTranslation();
  return (
    <Styled.DescriptionBlock>
      <Styled.Title as={TitleComponent}>{title}</Styled.Title>
      {start && (
        <Styled.Date>
          <Styled.LocaleDate>
            {start.toLocaleDateString()}
            {end && ` - ${end.toLocaleDateString()}`}
          </Styled.LocaleDate>
          <Styled.DateDuration>{getDateDurationText(t, start, end)}</Styled.DateDuration>
        </Styled.Date>
      )}
      {/* SKILL ICONS WITH TOOLTIP UNDER TITLE */}
      {!withSkillsDetails && (
        <Styled.TitleSkillIconContainer>
          {skills.map((skill) => (
            <Fragment key={skill.id}>
              <Styled.TitleSkillIcon
                alt={skill.name}
                data-tooltip-id={`timeline_event_modal_skill_tooltip${escapeForId(skill.id)}`}
                src={skill.icon}
              />
              <Tooltip
                content={skill.name}
                id={`timeline_event_modal_skill_tooltip${escapeForId(skill.id)}`}
                place="top"
                style={{ fontSize: FONT_SIZE.medium }}
              />
            </Fragment>
          ))}
        </Styled.TitleSkillIconContainer>
      )}

      <Styled.Description as={DescriptionComponent}>
        <TextChat text={text} />
      </Styled.Description>
    </Styled.DescriptionBlock>
  );
}

EventDescription.propTypes = {
  DescriptionComponent: PropTypes.elementType,
  end: PropTypes.instanceOf(Date),
  skills: PropTypes.arrayOf(
    PropTypes.shape({
      color: PropTypes.string,
      icon: PropTypes.string.isRequired,
      iconOutlined: PropTypes.string,
      id: PropTypes.string.isRequired,
      name: PropTypes.string.isRequired,
      text: PropTypes.string,
      usageRatio: PropTypes.number,
    }),
  ),
  start: PropTypes.instanceOf(Date),
  text: PropTypes.string.isRequired,
  title: PropTypes.string.isRequired,
  TitleComponent: PropTypes.elementType,
  withSkillsDetails: PropTypes.bool,
};

export default EventDescription;
