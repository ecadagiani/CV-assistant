import { useFocusAfterPress } from 'src/chat/inputFocus';

import * as Styled from './styles';

/** A button of the line, which changes with the press. */
function NoticeButton({ children, onPress }: { children: string; onPress: () => void }) {
  const focusAfterPress = useFocusAfterPress();
  return (
    <Styled.Button
      onClick={() => {
        focusAfterPress(onPress);
      }}
      type="button"
    >
      {children}
    </Styled.Button>
  );
}

export default NoticeButton;
