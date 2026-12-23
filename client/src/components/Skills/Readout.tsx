import { useTranslation } from 'react-i18next';

import type { SkillItem } from '@cv-assistant/contract/payloads.ts';

import { frenchSpacing } from 'src/utils/frenchSpacing';

import * as Styled from './cardStyles';

/** What a skill shows, and the skill behind it. */
type Sides = { back?: SkillItem | undefined; face: SkillItem };

type ReadoutProps = {
  picked: Sides | undefined;
  /** Every skill of the card. */
  sides: readonly Sides[];
};

/** The detail of the picked skill, at the bottom of its card. */
function Readout({ picked, sides }: ReadoutProps) {
  const { t } = useTranslation();
  const toDetail = ({ back, face: { score, tooltipText } }: Sides) =>
    [`${score}/5.`, tooltipText && frenchSpacing(tooltipText), back && `${t('skill_back_x', { name: back.name })}.`]
      .filter(Boolean)
      .join(' ');

  return (
    <Styled.Readout>
      <p aria-live="polite">
        {picked ? (
          <>
            <strong>{picked.face.name}</strong> {toDetail(picked)}
          </>
        ) : (
          t('Pick a skill')
        )}
      </p>
      {/* the room of the longest detail: the card keeps its height, whatever the visitor picks */}
      {sides
        .flatMap(({ back, face }) =>
          back
            ? [
                { back, face },
                { back: face, face: back },
              ]
            : [{ face }],
        )
        .map((side, index) => (
          <Styled.Room data-text={`${side.face.name} ${toDetail(side)}`} key={index} />
        ))}
    </Styled.Readout>
  );
}

export default Readout;
