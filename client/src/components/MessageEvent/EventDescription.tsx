import type { DialogTitle } from '@headlessui/react';

import { Fragment } from 'react';
import { useTranslation } from 'react-i18next';

import type { EventSkill } from '@cv-assistant/contract/payloads.ts';

import TextChat from 'src/components/TextChat';
import Tooltip from 'src/components/Tooltip';
import { FONT_SIZE } from 'src/styles';
import { getDateDurationText, getSinceDateText } from 'src/utils/date';
import { escapeForId } from 'src/utils/string';

import * as Styled from './styles';

type EventDescriptionProps = {
  end?: Date | undefined;
  /** The event goes on today: its date reads "Since January 2025". */
  ongoing?: boolean | undefined;
  skills?: EventSkill[] | undefined;
  start?: Date | undefined;
  text: string;
  title: string;
  /** The modal gives its own title component, for accessibility. */
  titleAs?: 'h2' | typeof DialogTitle | undefined;
  withSkillsDetails?: boolean | undefined;
};

function EventDescription({
  end,
  ongoing = false,
  skills = [],
  start,
  text,
  title,
  titleAs = 'h2',
  withSkillsDetails = false,
}: EventDescriptionProps) {
  const { i18n, t } = useTranslation();
  return (
    <Styled.DescriptionBlock>
      <Styled.Title as={titleAs}>{title}</Styled.Title>
      {start && (
        <Styled.Date>
          {ongoing ? (
            <Styled.DateDuration>{getSinceDateText(t, i18n.language, start)}</Styled.DateDuration>
          ) : (
            <>
              <Styled.LocaleDate>
                {start.toLocaleDateString()}
                {end && ` - ${end.toLocaleDateString()}`}
              </Styled.LocaleDate>
              <Styled.DateDuration>{getDateDurationText(t, start, end)}</Styled.DateDuration>
            </>
          )}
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

      <Styled.Description>
        <TextChat text={text} />
      </Styled.Description>
    </Styled.DescriptionBlock>
  );
}

export default EventDescription;
