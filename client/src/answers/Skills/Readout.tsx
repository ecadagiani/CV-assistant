import { Fragment } from 'react';
import { useTranslation } from 'react-i18next';

import { frenchSpacing } from 'src/utils/frenchSpacing';

import type { PlacedSkill } from './coordinates';

import * as Styled from './cardStyles';

type ReadoutProps = {
  picked: PlacedSkill | undefined;
  /** Every skill of the card. */
  skills: readonly PlacedSkill[];
};

/** The detail of the picked skill, at the bottom of its card. */
function Readout({ picked, skills }: ReadoutProps) {
  const { t } = useTranslation();
  const getDetail = ({ back, face: { score, tooltipText } }: Pick<PlacedSkill, 'back' | 'face'>) =>
    [`${score}/5.`, tooltipText && frenchSpacing(tooltipText), back && `${t('skill_back_x', { name: back.name })}.`]
      .filter(Boolean)
      .join(' ');

  return (
    <Styled.Readout>
      <p aria-live="polite">
        {picked ? (
          <>
            <strong>{picked.face.name}</strong> {getDetail(picked)}
          </>
        ) : (
          t('Pick a skill')
        )}
      </p>
      {/* reserves the space of the longest detail, so that the card keeps its height */}
      {skills.map(({ back, cell, face }) => (
        <Fragment key={cell}>
          <Styled.ReservedSpace data-text={`${face.name} ${getDetail({ back, face })}`} />
          {back && <Styled.ReservedSpace data-text={`${back.name} ${getDetail({ back: face, face: back })}`} />}
        </Fragment>
      ))}
    </Styled.Readout>
  );
}

export default Readout;
