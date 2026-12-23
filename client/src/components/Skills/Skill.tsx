import { useTranslation } from 'react-i18next';

import type { SkillItem } from '@cv-assistant/contract/payloads.ts';

import Cells from 'src/components/Cells';

import type { Position } from './coordinates';

import * as Styled from './cardStyles';

const MAX_SCORE = 5;

type SkillProps = {
  /** Another skill, which a press shows in place of this one. */
  back?: SkillItem | undefined;
  face: SkillItem;
  isFlipped: boolean;
  /** The skill that gives its name to the card. */
  isMain: boolean;
  isPicked: boolean;
  onFlip: () => void;
  onPick: () => void;
  position: Position;
};

/** A skill and its score. Pointing at it, reaching it with the keyboard or pressing it picks it. */
function Skill({ back, face, isFlipped, isMain, isPicked, onFlip, onPick, position }: SkillProps) {
  const { t } = useTranslation();
  const name = t('skill_x_score', { name: face.name, score: face.score });

  return (
    <Styled.Skill
      $hasBack={!!back}
      aria-label={back ? `${name}. ${t('skill_back_x', { name: back.name })}` : name}
      aria-pressed={back ? isFlipped : undefined}
      onClick={() => {
        if (back) onFlip();
        onPick();
      }}
      onFocus={({ currentTarget }) => {
        // not for a press, which picks the skill itself once it is over, unless it was a drag
        if (currentTarget.matches(':focus-visible')) onPick();
      }}
      onPointerEnter={({ pointerType }) => {
        if (pointerType === 'mouse') onPick();
      }}
      style={{ '--column': position.column, '--row': position.row }}
      type="button"
    >
      <Styled.Box $isMain={isMain} $isPicked={isPicked}>
        <Styled.Name>{face.name}</Styled.Name>
        <Cells full={face.score} total={MAX_SCORE} />
      </Styled.Box>
    </Styled.Skill>
  );
}

export default Skill;
