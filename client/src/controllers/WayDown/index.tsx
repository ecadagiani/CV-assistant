import { useTranslation } from 'react-i18next';

import Button from 'src/components/Button';

import * as Styled from './styles';

type WayDownProps = {
  /** An answer came, or grew, since the visitor scrolled up. */
  hasUnseenAnswer: boolean;
  onPress: () => void;
};

/** The way back to the last answer, for a visitor who scrolled up. */
function WayDown({ hasUnseenAnswer, onPress }: WayDownProps) {
  const { t } = useTranslation();

  return (
    <Styled.WayDown>
      <Button glyph="down" onClick={onPress}>
        {t(hasUnseenAnswer ? 'New answer' : 'Latest answer')}
      </Button>
    </Styled.WayDown>
  );
}

export default WayDown;
