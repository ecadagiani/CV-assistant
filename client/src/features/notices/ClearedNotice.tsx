import { useTranslation } from 'react-i18next';

import { useUndoRestart } from 'src/features/notices/useUndoRestart';

import NoticeButton from './NoticeButton';
import * as Styled from './styles';
import UndoCountdown from './UndoCountdown';

/** Offers to undo a restart. The time to do so stands still while the visitor points at the line, or has the focus in it. */
function ClearedNotice({ conversationId }: { conversationId: string }) {
  const { t } = useTranslation();
  const { isUndoHeld, setUndoHeld, undo, undoTimeLeft } = useUndoRestart();

  return (
    <Styled.Cleared
      onBlur={({ currentTarget }) => {
        setUndoHeld(currentTarget.matches(':hover'));
      }}
      onFocus={() => {
        setUndoHeld(true);
      }}
      onPointerEnter={() => {
        setUndoHeld(true);
      }}
      onPointerLeave={({ currentTarget }) => {
        setUndoHeld(currentTarget.contains(document.activeElement));
      }}
    >
      {t('Conversation cleared')}
      <NoticeButton onPress={undo}>{t('Undo')}</NoticeButton>
      <UndoCountdown getTimeLeft={undoTimeLeft} isHeld={isUndoHeld} key={conversationId} />
    </Styled.Cleared>
  );
}

export default ClearedNotice;
