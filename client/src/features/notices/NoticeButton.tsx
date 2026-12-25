import { useFocusAfterPress } from 'src/chat/inputFocus';

import * as Styled from './styles';

/** Once pressed, it leaves the page with its notice. */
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
