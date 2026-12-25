import { useAtomValue } from 'jotai';
import { useTranslation } from 'react-i18next';

import { isSendingBlockedState } from 'src/store/answer';
import { isContactFormOpenState } from 'src/store/contact';
import { suggestedRepliesState } from 'src/store/suggestedReplies';
import { isReadOnlyState } from 'src/store/urlFlags';

import * as Styled from './styles';
import SuggestedReply from './SuggestedReply';

/** While an answer is awaited, the buttons are hidden but keep their place: the text above them does not move. */
function SuggestedReplies() {
  const { t } = useTranslation();
  const replies = useAtomValue(suggestedRepliesState);
  const isSendingBlocked = useAtomValue(isSendingBlockedState);
  const isReadOnly = useAtomValue(isReadOnlyState);
  const isContactFormOpen = useAtomValue(isContactFormOpenState);

  if (isContactFormOpen || isReadOnly) return null;

  return (
    <Styled.SuggestedReplies $isWaiting={isSendingBlocked} aria-label={t('Suggested replies')} role="group">
      {replies.map(({ id, payload, text }) => (
        <SuggestedReply key={id} payload={payload} text={text} />
      ))}
    </Styled.SuggestedReplies>
  );
}

export default SuggestedReplies;
