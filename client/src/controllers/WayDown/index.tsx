import { useAtomValue } from 'jotai';
import { useTranslation } from 'react-i18next';

import { useFocusAfterPress } from 'src/chat/inputFocus';
import Glyph from 'src/components/Glyph';
import { isContactFormOpenState } from 'src/store/contact';

import * as Styled from './styles';

type WayDownProps = {
  /** An answer came, or grew, since the visitor scrolled up. */
  hasUnseenAnswer: boolean;
  onPress: () => void;
};

/** The way back to the last answer, for a visitor who scrolled up. Not over the contact form, which they came to fill. */
function WayDown({ hasUnseenAnswer, onPress }: WayDownProps) {
  const { t } = useTranslation();
  const isContactFormOpen = useAtomValue(isContactFormOpenState);
  const focusAfterPress = useFocusAfterPress();

  if (isContactFormOpen) return null;

  return (
    <Styled.WayDown>
      <Styled.Button
        onClick={() => {
          focusAfterPress(onPress);
        }}
        type="button"
      >
        {hasUnseenAnswer && <Styled.UnseenCell />}
        {t(hasUnseenAnswer ? 'New answer' : 'Latest answer')}
        <Glyph name="down" />
      </Styled.Button>
    </Styled.WayDown>
  );
}

export default WayDown;
