import { useTranslation } from 'react-i18next';

import GlyphButton from 'src/ui/GlyphButton';

import * as Styled from './styles';

type StepButtonsProps = {
  /** The picture in view. */
  index: number;
  onStep: (step: -1 | 1) => void;
  total: number;
};

function StepButtons({ index, onStep, total }: StepButtonsProps) {
  const { t } = useTranslation();
  const position = index + 1;

  // aria-disabled at both ends: a disabled button would lose the focus, and the arrow keys would stop working
  return (
    <Styled.StepButtons>
      <GlyphButton
        aria-disabled={position === 1}
        glyph="previous"
        label={t('Previous picture')}
        onClick={() => {
          onStep(-1);
        }}
      />
      <span aria-live="polite">
        {position}/{total}
      </span>
      <GlyphButton
        aria-disabled={position === total}
        glyph="next"
        label={t('Next picture')}
        onClick={() => {
          onStep(1);
        }}
      />
    </Styled.StepButtons>
  );
}

export default StepButtons;
