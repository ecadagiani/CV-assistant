import { useAtomValue } from 'jotai';
import { useTranslation } from 'react-i18next';

import { isSendingBlockedState } from 'src/store/answer';
import { isContactFormOpenState } from 'src/store/contact';
import { repliesState } from 'src/store/replies';
import { isReadOnlyState } from 'src/store/urlFlags';

import Reply from './Reply';
import * as Styled from './styles';

/**
 * What the visitor can ask in one press. While an answer is awaited, the replies are hidden but keep their place, so
 * that the text above them does not move.
 */
function Replies() {
  const { t } = useTranslation();
  const replies = useAtomValue(repliesState);
  const isSendingBlocked = useAtomValue(isSendingBlockedState);
  const isReadOnly = useAtomValue(isReadOnlyState);
  const isContactFormOpen = useAtomValue(isContactFormOpenState);

  if (isContactFormOpen || isReadOnly) return null;

  return (
    <Styled.Replies $isWaiting={isSendingBlocked} aria-label={t('Suggested replies')} role="group">
      {replies.map(({ id, payload, text }) => (
        <Reply key={id} payload={payload} text={text} />
      ))}
    </Styled.Replies>
  );
}

export default Replies;
