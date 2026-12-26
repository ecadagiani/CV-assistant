import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { holdUndo } from 'src/chat/connection/conversation';
import { useConversationActions } from 'src/chat/connection/useConversationActions';

import NoticeButton from './NoticeButton';
import * as Styled from './styles';
import UndoCountdown from './UndoCountdown';

/** Offers to undo a restart. The countdown pauses while the visitor points at the line, or has the focus in it. */
function ClearedNotice({ conversationId }: { conversationId: string }) {
  const { t } = useTranslation();
  const { undo } = useConversationActions();
  const [isPointedAt, setIsPointedAt] = useState(false);
  const [hasFocus, setHasFocus] = useState(false);
  const isHeld = isPointedAt || hasFocus;

  useEffect(
    function holdTimeLeft() {
      return isHeld ? holdUndo() : undefined;
    },
    [isHeld],
  );

  return (
    <Styled.Cleared
      onBlur={() => {
        setHasFocus(false);
      }}
      onFocus={() => {
        setHasFocus(true);
      }}
      onPointerEnter={() => {
        setIsPointedAt(true);
      }}
      onPointerLeave={() => {
        setIsPointedAt(false);
      }}
    >
      {t('Conversation cleared')}
      <NoticeButton onPress={undo}>{t('Undo')}</NoticeButton>
      {/* the next restart has its own countdown */}
      <UndoCountdown isHeld={isHeld} key={conversationId} />
    </Styled.Cleared>
  );
}

export default ClearedNotice;
