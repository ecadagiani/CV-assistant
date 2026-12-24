import { useFocusAfterPress } from 'src/chat/inputFocus';

import * as Styled from './styles';

/** The button of a notice. Once pressed, both leave the page. */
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
