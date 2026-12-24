import { useTranslation } from 'react-i18next';

import Cells from 'src/ui/Cells';

import type { PlacedSkill } from './coordinates';

import * as Styled from './cardStyles';

const MAX_SCORE = 5;

type SkillProps = {
  isPicked: boolean;
  /** Shows the other skill of the cell. */
  onFlip: () => void;
  onPick: () => void;
  skill: PlacedSkill;
};

/** A skill and its score. Pointing at it, reaching it with the keyboard or pressing it picks it. */
function Skill({ isPicked, onFlip, onPick, skill: { back, face, isFlipped, isMain, position } }: SkillProps) {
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
        // a press gives the focus too, but it can be the start of a drag: the click picks the skill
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
