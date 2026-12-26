import { useAtomValue } from 'jotai';
import { useTranslation } from 'react-i18next';

import { useFocusAfterPress } from 'src/chat/inputFocus';
import { isContactFormOpenState } from 'src/store/contact';
import Glyph from 'src/ui/Glyph';

import * as Styled from './styles';

type LatestAnswerButtonProps = {
  hasUnseenAnswer: boolean;
  onPress: () => void;
};

function LatestAnswerButton({ hasUnseenAnswer, onPress }: LatestAnswerButtonProps) {
  const { t } = useTranslation();
  const isContactFormOpen = useAtomValue(isContactFormOpenState);
  const focusAfterPress = useFocusAfterPress();

  if (isContactFormOpen) return null;

  return (
    <Styled.Overlay>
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
    </Styled.Overlay>
  );
}

export default LatestAnswerButton;
