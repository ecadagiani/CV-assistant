import cx from 'classnames';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import ReactMarkdown from 'react-markdown';

import type { EventSkill } from '@cv-assistant/contract/payloads.ts';

import Tooltip from 'src/components/Tooltip';
import { useFlip } from 'src/hooks/useFlip';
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
  const skillTextsRef = useFlip<HTMLUListElement>(sortedSkills.map((x) => x.id).join(''));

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
      <Styled.SkillTextContainer ref={skillTextsRef}>
        {sortedSkills.map((skill) => (
          <Styled.SkillTextItem
            className={cx({ highlighted: highlightedSkill === skill.id })}
            data-flip-id={skill.id}
            key={skill.id}
          >
            <Styled.SkillTextIcon alt={t(skill.name)} src={skill.icon} />
            <Styled.SkillTextText>
              <Styled.SkillTextTitle>{t(skill.name)}</Styled.SkillTextTitle>
              <ReactMarkdown>{t(skill.text ?? '')}</ReactMarkdown>
            </Styled.SkillTextText>
          </Styled.SkillTextItem>
        ))}
      </Styled.SkillTextContainer>
    </>
  );
}

export default EventSkillsBubble;
