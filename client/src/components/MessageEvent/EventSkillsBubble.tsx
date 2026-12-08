import cx from 'classnames';
import { useState } from 'react';
import { Flipped, Flipper } from 'react-flip-toolkit';
import { useTranslation } from 'react-i18next';
import ReactMarkdown from 'react-markdown';

import type { EventSkill } from 'contract/payloads';

import Tooltip from 'src/components/Tooltip';
import { applyColor } from 'src/styles/colors';
import { escapeForId } from 'src/utils/string';

import * as Styled from './styles';

function EventSkillsBubble({ skills }: { skills: EventSkill[] }) {
  const { t } = useTranslation();
  const [highlightedSkill, setHighlightedSkill] = useState<null | string>(null);
  const skillsWithUsageRatio = skills.filter((skill) => !!skill.usageRatio);
  const skillsWithText = skills.filter((skill) => !!skill.text);

  // deepcode ignore NoZeroReturnedInSort: add highlightedSkill in first, and other after
  const sortedSkills = skillsWithText.sort((a) => (a.id === highlightedSkill ? -1 : 1));

  return (
    <>
      <Styled.SkillUsageBarContainer>
        {skillsWithUsageRatio.map((skill) => (
          <Styled.SkillUsageBarItem
            $color={applyColor(skill.color)}
            $ratio={skill.usageRatio}
            data-tooltip-id={`timeline_event_modal_skillbar_tooltip${escapeForId(skill.id)}`}
            key={skill.id}
            onMouseEnter={() => {
              setHighlightedSkill(skill.id);
            }}
          >
            {/* eslint-disable-next-line @typescript-eslint/prefer-nullish-coalescing -- an empty outlined icon falls back to the icon */}
            <Styled.SkillUsageBarIcons alt={t(skill.name)} src={skill.iconOutlined || skill.icon} />
            <Tooltip
              content={t(skill.name)}
              id={`timeline_event_modal_skillbar_tooltip${escapeForId(skill.id)}`}
              place="top"
            />
          </Styled.SkillUsageBarItem>
        ))}
      </Styled.SkillUsageBarContainer>
      <Styled.SkillTextContainer>
        <Flipper flipKey={sortedSkills.map((x) => x.id).join('')}>
          {sortedSkills.map((skill) => (
            <Flipped flipId={skill.id} key={skill.id}>
              <Styled.SkillTextItem className={cx({ highlighted: highlightedSkill === skill.id })}>
                <Styled.SkillTextIcon alt={t(skill.name)} src={skill.icon} />
                <Styled.SkillTextText>
                  <Styled.SkillTextTitle>{t(skill.name)}</Styled.SkillTextTitle>
                  <ReactMarkdown>{t(skill.text ?? '')}</ReactMarkdown>
                </Styled.SkillTextText>
              </Styled.SkillTextItem>
            </Flipped>
          ))}
        </Flipper>
      </Styled.SkillTextContainer>
    </>
  );
}

export default EventSkillsBubble;
